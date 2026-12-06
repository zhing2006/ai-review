#!/bin/sh
set -eu

die() { printf '%s\n' "$*" >&2; exit 1; }
usage() {
    printf '%s\n' \
        'install.sh --tool claude,codex,agy,pi,agents|all --scope project|user' \
        '           [--project-dir PATH | --user-dir PATH] [--dry-run] [--replace]' \
        'Repeat --tool or use commas. Scope aliases: local, global.'
}

tools=
scope=
project_dir=
user_dir=
dry_run=no
replace=no
while [ "$#" -gt 0 ]; do
    case "$1" in
        -h|--help|-Help) usage; exit 0 ;;
        --dry-run|-DryRun) dry_run=yes; shift; continue ;;
        --replace|-Replace) replace=yes; shift; continue ;;
        *=*) option=${1%%=*}; value=${1#*=}; shift ;;
        *) [ "$#" -ge 2 ] || die "Missing value for $1"
           option=$1; value=$2; shift 2 ;;
    esac
    [ -n "$value" ] || die "Empty value for $option"
    case "$option" in
        --tool|--tools|-Tool) tools=${tools:+$tools,}$value ;;
        --scope|-Scope) scope=$value ;;
        --project-dir|-ProjectDir) project_dir=$value ;;
        --user-dir|-UserDir) user_dir=$value ;;
        *) die "Unknown option: $option" ;;
    esac
done
[ -n "$tools" ] || die 'Specify --tool (or --help).'
case "$scope" in
    local|project) [ -z "$user_dir" ] || die '--user-dir requires user scope'
                   scope=project; base=${project_dir:-.} ;;
    global|user) [ -z "$project_dir" ] || die '--project-dir requires project scope'
                 scope=user; base=${user_dir:-${HOME:?Home directory unavailable}} ;;
    *) die 'Specify --scope project or user.' ;;
esac
case "$base" in '~') base=$HOME ;; '~/'*) base=$HOME/${base#'~/'} ;; esac
base=$(CDPATH= cd -P -- "$base" && pwd -P) || die 'Root directory must exist.'
source_dir=$(CDPATH= cd -P -- "$(dirname -- "$0")/skills/ai-review" && pwd -P)
[ -f "$source_dir/SKILL.md" ] || die "Missing skill: $source_dir"

# Resolve existing ancestors so symlinked discovery directories share a lock.
physical_dir() (
    if [ -d "$1" ]; then CDPATH= cd -P -- "$1" && pwd -P
    elif [ -e "$1" ] || [ -L "$1" ]; then die "Expected a directory: $1"
    else parent=$(physical_dir "$(dirname -- "$1")") || exit 1
         printf '%s/%s\n' "${parent%/}" "${1##*/}"
    fi
)

shared=no; claude=no; agy=no
while [ -n "$tools" ]; do
    token=${tools%%,*}
    case "$tools" in *,*) tools=${tools#*,}; [ -n "$tools" ] || die 'Empty tool name' ;; *) tools= ;; esac
    token=$(printf '%s' "$token" | tr '[:upper:]' '[:lower:]' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
    case "$token" in
        all) claude=yes; shared=yes; [ "$scope" = project ] || agy=yes ;;
        claude|claudecode|claude-code) claude=yes ;;
        agents|.agents|codex|pi) shared=yes ;;
        agy) if [ "$scope" = project ]; then shared=yes; else agy=yes; fi ;;
        *) die "Unknown tool: $token" ;;
    esac
done
set --
for prefix in .agents .claude .gemini/config; do
    case "$prefix" in
        .agents) [ "$shared" = yes ] || continue ;;
        .claude) [ "$claude" = yes ] || continue ;;
        .gemini/config) [ "$agy" = yes ] || continue ;;
    esac
    parent=$(physical_dir "${base%/}/$prefix/skills") || exit 1
    duplicate=no
    for selected do [ "$parent" != "$selected" ] || duplicate=yes; done
    [ "$duplicate" = yes ] || set -- "$@" "$parent"
done

validate_tree() {
    [ -d "$1" ] && [ ! -L "$1" ] || die "Expected an ordinary directory: $1"
    invalid=$(find "$1" ! -type d ! -type f -print) || die "Could not inspect $1"
    [ -z "$invalid" ] || die "Unsupported entry in skill: $invalid"
}
validate_tree "$source_dir"

same_tree() {
    if diff -qr "$1" "$2" >/dev/null; then return 0
    else result=$?; [ "$result" -eq 1 ] || die "Unable to compare $1 and $2"; return 1
    fi
}
classify() (
    dest=$1/ai-review
    case "$dest/" in "$source_dir/"*) die "Source overlaps destination: $dest" ;; esac
    case "$source_dir/" in "$dest/"*) die "Source overlaps destination: $dest" ;; esac
    if [ ! -e "$dest" ] && [ ! -L "$dest" ]; then printf 'install\n'; return; fi
    validate_tree "$dest"
    if same_tree "$source_dir" "$dest"; then printf 'unchanged\n'; return; fi
    [ "$replace" = yes ] || die "Different contents at $dest; inspect before using --replace."
    [ -f "$dest/SKILL.md" ] || die "Refusing to replace a non-skill directory: $dest"
    printf 'replace\n'
)
copy_tree() (
    mkdir -- "$2" || exit 1
    for entry in "$1"/* "$1"/.[!.]* "$1"/..?*; do
        [ -e "$entry" ] || continue
        name=${entry##*/}
        [ ! -L "$entry" ] || die "Refusing to copy a link: $entry"
        if [ -d "$entry" ]; then copy_tree "$entry" "$2/$name" || exit 1
        elif [ -f "$entry" ]; then cp -p -- "$entry" "$2/$name" || exit 1
        else die "Unsupported entry: $entry"
        fi
    done
)
install_one() (
    parent=$1; dest=$parent/ai-review
    action=$(classify "$parent") || exit 1
    if [ "$action" = unchanged ]; then printf '%-9s %s\n' "$action" "$dest"; return; fi
    container=$(CDPATH= cd -P -- "$parent/.." && pwd -P) || exit 1
    work=$(mktemp -d "$container/.ai-review-XXXXXXXX") || exit 1
    published=no
    cleanup() {
        status=$?
        trap - 0 HUP INT TERM
        if [ -d "$work/previous" ] && [ "$published" = no ]; then
            if [ -e "$dest" ] || [ -L "$dest" ] || ! mv -- "$work/previous" "$dest"; then
                printf 'Previous installation preserved at %s/previous\n' "$work" >&2
                exit 1
            fi
        fi
        case "$work" in "$container"/.ai-review-*)
            [ "$(CDPATH= cd -P -- "$work" && pwd -P)" = "$work" ] || exit 1
            rm -rf -- "$work" || exit 1 ;;
            *) exit 1 ;;
        esac
        exit "$status"
    }
    trap cleanup 0
    trap 'exit 1' HUP INT TERM
    copy_tree "$source_dir" "$work/new" || exit 1
    same_tree "$source_dir" "$work/new" || die 'Source changed while staging; retry.'
    if [ "$action" = replace ]; then mv -- "$dest" "$work/previous" || exit 1; fi
    if [ -e "$dest" ] || [ -L "$dest" ]; then die "Destination appeared during install: $dest"; fi
    mv -- "$work/new" "$dest" || exit 1
    published=yes
    printf '%-9s %s\n' "$action" "$dest"
)

with_locks() (
    if [ "$1" = -- ]; then
        shift
        for parent do classify "$parent" >/dev/null || exit 1; done
        for parent do install_one "$parent" || exit 1; done
        return
    fi
    parent=$1; shift
    mkdir -p -- "$parent" || exit 1
    guard=$parent/.ai-review.install-lock
    mkdir -- "$guard" 2>/dev/null || die "Cannot acquire install lock: $guard"
    trap 'rmdir -- "$guard"' 0
    trap 'exit 1' HUP INT TERM
    with_locks "$@"
)
writes=no
for parent do
    action=$(classify "$parent") || exit 1
    if [ "$action" != unchanged ]; then writes=yes; fi
    if [ "$dry_run" = yes ]; then printf '%-9s %s/ai-review\n' "$action" "$parent"; fi
done
if [ "$dry_run" = yes ]; then exit 0; fi
if [ "$writes" = no ]; then
    for parent do printf '%-9s %s/ai-review\n' unchanged "$parent"; done
else
    with_locks "$@" -- "$@"
fi
