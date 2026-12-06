#!/usr/bin/env python3
"""Collect a read-only GitHub PR snapshot using gh. Run from the PR checkout or pass --repo and --pr."""

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timezone


class QueryError(Exception):
    pass


def call(args, allowed=(0,)):
    result = subprocess.run(["gh", *args], capture_output=True, text=True, encoding="utf-8")
    if result.returncode not in allowed:
        raise QueryError(result.stderr.strip() or f"gh exited {result.returncode}")
    return result


def data(args):
    return json.loads(call(args).stdout)


def graph(query, variables):
    args = ["api", "graphql", "-f", "query=" + query]
    for key, value in variables.items():
        if value is not None:
            args.extend(["-F" if isinstance(value, int) else "-f", f"{key}={value}"])
    response = data(args)
    if response.get("errors"):
        raise QueryError(str(response["errors"]))
    return response["data"]


PAGE = "pageInfo{hasNextPage endCursor}"
ACTOR = "author{login}"
COMMENT = "id databaseId createdAt updatedAt url " + ACTOR
FIELDS = ",".join(("number", "url", "state", "isDraft", "mergedAt", "mergeCommit", "closedAt",
                   "baseRefName", "baseRefOid",
                   "headRefName", "headRefOid", "headRepository", "headRepositoryOwner",
                   "mergeable", "mergeStateStatus", "reviewDecision"))


def pages(fetch):
    cursor = None
    while True:
        page = fetch(cursor)
        yield from page["nodes"]
        if not page["pageInfo"]["hasNextPage"]:
            return
        after = page["pageInfo"]["endCursor"]
        if not after or after == cursor:
            raise QueryError("Pagination cursor did not advance")
        cursor = after


def pr_nodes(pr_id, field, selection):
    query = ("query($id:ID!,$cursor:String){node(id:$id){... on PullRequest{"
             + field + "(first:100,after:$cursor){" + PAGE + " nodes{"
             + selection + "}}}}}")
    return pages(lambda cursor: graph(query, {"id": pr_id, "cursor": cursor})["node"][field])


def thread_comments(thread, body):
    first = thread["comments"]
    query = ("query($id:ID!,$cursor:String!){node(id:$id){... on PullRequestReviewThread"
             "{comments(first:100,after:$cursor){" + PAGE + " nodes{" + COMMENT + body + "}}}}}")

    def fetch(cursor):
        if cursor is None:
            return first
        return graph(query, {"id": thread["id"], "cursor": cursor})["node"]["comments"]

    return list(pages(fetch))


def checks_for(repo, number, allow_empty):
    result = call(["pr", "checks", str(number), "--repo", repo, "--json",
                   "name,bucket,completedAt,link,workflow"], allowed=(0, 1, 8))
    if not result.stdout.strip():
        if "no checks reported" not in result.stderr.lower():
            raise QueryError(result.stderr.strip() or "Check query returned no data")
        items = []
    else:
        items = json.loads(result.stdout)
    if not isinstance(items, list):
        raise QueryError("Invalid check response")
    return items, (bool(items) or allow_empty) and all(
        item["bucket"] in ("pass", "skipping") for item in items)


def snapshot(repo, number, details=False, allow_empty=False):
    def view():
        return data(["pr", "view", str(number), "--repo", repo, "--json", FIELDS])

    meta = view()
    if meta["state"] != "OPEN":
        return {"pr": meta, "terminal": True}
    owner, name = repo.split("/")
    query = """
    query($owner:String!,$name:String!,$number:Int!){
      viewer{login} repository(owner:$owner,name:$name){pullRequest(number:$number){
        id commits(last:1){nodes{commit{oid committedDate}}}
        reactionGroups{content reactors{totalCount}}
      }}
    }"""
    root = graph(query, {"owner": owner, "name": name, "number": number})
    viewer = root["viewer"]["login"]
    pr = root["repository"]["pullRequest"]
    tip = pr["commits"]["nodes"][0]["commit"]
    if tip["oid"] != meta["headRefOid"]:
        raise QueryError("Revision changed during snapshot; refresh")
    times = [tip["committedDate"]]
    reaction_counts = {r["content"]: r["reactors"]["totalCount"] for r in pr["reactionGroups"]}
    body = " body" if details else ""

    def note_activity(node):
        if (node.get("author") or {}).get("login") != viewer:
            times.extend(node[k] for k in ("updatedAt", "submittedAt", "createdAt") if node.get(k))

    comments = list(pr_nodes(pr["id"], "comments", COMMENT + body))
    reviews = list(pr_nodes(pr["id"], "reviews", "id state submittedAt updatedAt url " + ACTOR + body))
    for node in comments + reviews:
        note_activity(node)
    selection = ("id isResolved isOutdated path line comments(first:100){" + PAGE +
                 " nodes{" + COMMENT + body + "}}")
    threads = list(pr_nodes(pr["id"], "reviewThreads", selection))
    for thread in threads:
        thread["comments"] = thread_comments(thread, body)
        for node in thread["comments"]:
            note_activity(node)

    checks, checks_ok = checks_for(repo, number, allow_empty)
    for item in checks:
        completed = item.get("completedAt")
        if completed and not completed.startswith("0001-"):
            times.append(completed)
    behind = data(["api", f"repos/{repo}/compare/{meta['baseRefOid']}...{meta['headRefOid']}",
                   "--jq", ".behind_by"])
    if type(behind) is not int or behind < 0:
        raise QueryError("Invalid base comparison")
    latest = max(datetime.fromisoformat(t.replace("Z", "+00:00")) for t in times)
    quiet = (datetime.now(timezone.utc) - latest).total_seconds()
    refreshed = view()
    if refreshed["state"] != "OPEN":
        return {"pr": refreshed, "terminal": True}
    if any(refreshed[key] != meta[key] for key in ("headRefOid", "baseRefOid", "baseRefName", "headRefName")):
        raise QueryError("Revision changed during snapshot; refresh")
    gates = {
        "checks_ok": checks_ok, "behind_by": behind,
        "unresolved_threads": sum(not t["isResolved"] for t in threads),
        "last_activity": latest.isoformat(), "quiet_seconds": int(quiet),
        "quiet_10_minutes": quiet >= 600, "reactions": reaction_counts,
        "positive_without_eyes": bool(reaction_counts.get("THUMBS_UP")) and not reaction_counts.get("EYES"),
        "merge_ready": (not refreshed["isDraft"] and behind == 0 and refreshed["mergeable"] == "MERGEABLE"
                        and refreshed["mergeStateStatus"] in ("CLEAN", "HAS_HOOKS")
                        and refreshed["reviewDecision"] not in ("REVIEW_REQUIRED", "CHANGES_REQUESTED"))
    }
    return {"pr": refreshed, "terminal": False, "viewer": viewer, "checks": checks, "gates": gates,
            "threads": threads, "reviews": reviews, "comments": comments}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", help="GitHub OWNER/REPO; defaults to the current repository")
    parser.add_argument("--pr", type=int, help="PR number; defaults to the current branch's PR")
    parser.add_argument("--details", action="store_true", help="Include untrusted GitHub comment text")
    parser.add_argument("--allow-no-checks", action="store_true", help="Allow verified repositories without CI")
    args = parser.parse_args()
    try:
        repo = args.repo or data(["repo", "view", "--json", "nameWithOwner"])["nameWithOwner"]
        if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
            raise QueryError("Expected OWNER/REPO")
        number = args.pr
        if number is None:
            current = data(["pr", "view", "--json", "number,url"])
            if current["url"].split("/pull/")[0].lower().rstrip("/") != "https://github.com/" + repo.lower():
                raise QueryError("Current branch PR belongs to a different repository; specify --pr")
            number = current["number"]
        if number <= 0:
            raise QueryError("Expected a positive PR number")
        print(json.dumps(snapshot(repo, number, args.details, args.allow_no_checks), ensure_ascii=True, indent=2))
    except (OSError, QueryError, ValueError, KeyError, IndexError, TypeError) as exc:
        print(f"Cannot verify PR state: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
