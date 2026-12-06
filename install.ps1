# Install the packaged skill with PowerShell and the .NET filesystem APIs.
$ErrorActionPreference = 'Stop'
$comparison = [StringComparison]::Ordinal
$comparer = [StringComparer]::Ordinal
if ([IO.Path]::DirectorySeparatorChar -eq '\') {
    $comparison = [StringComparison]::OrdinalIgnoreCase
    $comparer = [StringComparer]::OrdinalIgnoreCase
}

$selected = [Collections.Generic.List[string]]::new()
$scope = $projectDir = $userDir = ''
$dryRun = $replace = $false
for ($i = 0; $i -lt $args.Count; $i++) {
    $option = [string]$args[$i]
    if ($option -in '-h', '--help', '-Help') {
        'install.ps1 -Tool claude,codex,agy,pi,agents|all -Scope project|user'
        '            [-ProjectDir PATH | -UserDir PATH] [-DryRun] [-Replace]'
        'Repeat -Tool or use commas. GNU-style --options are also accepted.'
        return
    }
    if ($option -in '-DryRun','--dry-run') { $dryRun = $true; continue }
    if ($option -in '-Replace','--replace') { $replace = $true; continue }
    $pair = $option -split '=', 2
    if ($pair.Count -eq 2) {
        $option, $value = $pair
    } else {
        if (++$i -ge $args.Count) { throw "Missing value for $option" }
        $value = $args[$i] -join ','
    }
    if (!$value) { throw "Empty value for $option" }
    switch ($option) {
        { $_ -in '-Tool','--tool','--tools' } {
            foreach ($item in $value.Split(',')) {
                $name = $item.Trim().ToLowerInvariant()
                if ($name -in 'claude-code','claudecode') { $name = 'claude' }
                if ($name -eq '.agents') { $name = 'agents' }
                if ($name -eq 'all') {
                    foreach ($tool in 'claude','codex','agy','pi','agents') { $selected.Add($tool) }
                } elseif ($name -in 'claude','codex','agy','pi','agents') { $selected.Add($name) }
                else { throw "Unknown tool: $item" }
            }
        }
        { $_ -in '-Scope','--scope' } { $scope = $value }
        { $_ -in '-ProjectDir','--project-dir' } { $projectDir = $value }
        { $_ -in '-UserDir','--user-dir' } { $userDir = $value }
        default { throw "Unknown option: $option" }
    }
}
if (!$selected.Count) { throw 'Specify -Tool (or -Help).' }
if ($scope -in 'project','local') {
    if ($userDir) { throw '-UserDir requires user scope.' }
    $base = if ($projectDir) { $projectDir } else { (Get-Location).Path }
} elseif ($scope -in 'user','global') {
    if ($projectDir) { throw '-ProjectDir requires project scope.' }
    $base = if ($userDir) { $userDir } else { $HOME }
} else { throw 'Specify -Scope project or user.' }

function Get-Entry([string]$Path) {
    try { Get-Item -Force -LiteralPath $Path -ErrorAction Stop }
    catch [Management.Automation.ItemNotFoundException] { return $null }
}

# Follow existing ancestor links, including a symlinked host skills directory.
function Get-PhysicalDirectory([string]$Path, [int]$Depth = 0) {
    if ($Depth -gt 40) { throw "Directory link cycle: $Path" }
    $full = [IO.Path]::GetFullPath($Path)
    $parent = [IO.Path]::GetPathRoot($full)
    $parts = $full.Substring($parent.Length).Split(
        [char[]]@([IO.Path]::DirectorySeparatorChar,[IO.Path]::AltDirectorySeparatorChar),
        [StringSplitOptions]::RemoveEmptyEntries)
    foreach ($part in $parts) {
        $next = [IO.Path]::Combine($parent, $part)
        $entry = Get-Entry $next
        if ($entry -and ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            $target = @($entry.Target)[0]
            if (!$target) { throw "Cannot resolve directory link: $next" }
            if (![IO.Path]::IsPathRooted($target)) { $target = [IO.Path]::Combine($parent, $target) }
            $next = Get-PhysicalDirectory $target ($Depth + 1)
            if (![IO.Directory]::Exists($next)) { throw "Missing linked directory: $next" }
        } elseif ($entry -and !$entry.PSIsContainer) { throw "Expected a directory: $next" }
        $parent = $next
    }
    return $parent
}

function Get-Digest([string]$Path) {
    $stream = [IO.File]::OpenRead($Path)
    try {
        $sha = [Security.Cryptography.SHA256]::Create()
        try { return [Convert]::ToBase64String($sha.ComputeHash($stream)) }
        finally { $sha.Dispose() }
    } finally { $stream.Dispose() }
}

function Get-Tree([string]$Dir) {
    $root = Get-Entry $Dir
    if (!$root -or !$root.PSIsContainer -or ($root.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Expected an ordinary skill directory: $Dir"
    }
    $index = [Collections.Generic.Dictionary[string,string]]::new($comparer)
    $pending = [Collections.Generic.Stack[string]]::new()
    $pending.Push($Dir)
    while ($pending.Count) {
        foreach ($entry in Get-ChildItem -Force -LiteralPath $pending.Pop()) {
            if ($entry.Name -ceq '__pycache__' -or $entry.Extension -cin '.pyc','.pyo') { continue }
            if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Link inside skill: $($entry.FullName)" }
            $rel = $entry.FullName.Substring($Dir.Length + 1)
            if ($entry.PSIsContainer) {
                $index.Add($rel, 'dir')
                $pending.Push($entry.FullName)
            } else {
                $index.Add($rel, (Get-Digest $entry.FullName))
            }
        }
    }
    return ,$index
}

function Test-SameTree($Left, $Right) {
    if ($Left.Count -ne $Right.Count) { return $false }
    foreach ($key in $Left.Keys) {
        if (!$Right.ContainsKey($key) -or $Left[$key] -cne $Right[$key]) { return $false }
    }
    return $true
}

function Get-Action([string]$Dest) {
    $sep = [IO.Path]::DirectorySeparatorChar
    if (($Dest + $sep).StartsWith($sourceDir + $sep, $comparison) -or
        ($sourceDir + $sep).StartsWith($Dest + $sep, $comparison)) { throw "Source overlaps destination: $Dest" }
    if (!(Get-Entry $Dest)) { return 'install' }
    $current = Get-Tree $Dest
    if (Test-SameTree $expected $current) { return 'unchanged' }
    if (!$replace) { throw "Different contents at $Dest; inspect before using -Replace." }
    if (![IO.File]::Exists([IO.Path]::Combine($Dest, 'SKILL.md'))) { throw "Refusing to replace a non-skill directory: $Dest" }
    return 'replace'
}

function Install-One([string]$Dest, [string]$Action) {
    if ($Action -ne 'unchanged') {
        $parent = [IO.Path]::GetDirectoryName($Dest)
        $container = [IO.Path]::GetDirectoryName($parent)
        $work = [IO.Path]::Combine($container, '.ai-review-' + [Guid]::NewGuid().ToString('N'))
        $staged = [IO.Path]::Combine($work, 'new')
        $backup = [IO.Path]::Combine($work, 'previous')
        $published = $false
        [void][IO.Directory]::CreateDirectory($staged)
        try {
            foreach ($rel in $expected.Keys) {
                $file = [IO.Path]::Combine($staged, $rel)
                if ($expected[$rel] -eq 'dir') { [void][IO.Directory]::CreateDirectory($file); continue }
                [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))
                [IO.File]::Copy([IO.Path]::Combine($sourceDir, $rel), $file)
            }
            if (!(Test-SameTree $expected (Get-Tree $staged))) { throw 'Source changed while staging; retry.' }
            if ($Action -eq 'replace') { [IO.Directory]::Move($Dest, $backup) }
            [IO.Directory]::Move($staged, $Dest)
            $published = $true
        } finally {
            if (!$published -and [IO.Directory]::Exists($backup) -and !(Get-Entry $Dest)) {
                try { [IO.Directory]::Move($backup, $Dest) }
                catch { Write-Warning "Rollback failed. Previous installation is at $backup" }
            }
            if (!$published -and [IO.Directory]::Exists($backup)) {
                Write-Warning "Previous installation preserved at $backup"
            } else {
                $physical = Get-PhysicalDirectory $work
                if (!$physical.Equals($work, $comparison) -or
                    !([IO.Path]::GetDirectoryName($physical)).Equals($container, $comparison)) {
                    throw "Unexpected staging directory: $physical"
                }
                [IO.Directory]::Delete($physical, $true)
            }
        }
    }
    '{0,-9} {1}' -f $Action, $Dest
}

$baseItem = Get-Entry $base
if (!$baseItem -or !$baseItem.PSIsContainer) { throw "Root directory must exist: $base" }
$basePath = Get-PhysicalDirectory $baseItem.FullName
$sourceDir = Get-PhysicalDirectory (Join-Path $PSScriptRoot 'skills/ai-review')
$expected = Get-Tree $sourceDir
if (!$expected.ContainsKey('SKILL.md')) { throw "Missing skill: $sourceDir" }
$targets = [Collections.Generic.SortedSet[string]]::new($comparer)
foreach ($tool in $selected) {
    $prefix = if ($tool -eq 'claude') { '.claude/skills' }
              elseif ($tool -eq 'agy' -and $scope -in 'user','global') { '.gemini/config/skills' }
              else { '.agents/skills' }
    $parent = Get-PhysicalDirectory (Join-Path $basePath $prefix)
    [void]$targets.Add([IO.Path]::Combine($parent, 'ai-review'))
}
$plan = [Collections.Generic.Dictionary[string,string]]::new($comparer)
foreach ($dest in $targets) { $plan.Add($dest, (Get-Action $dest)) }
if ($dryRun -or !($plan.Values | Where-Object { $_ -ne 'unchanged' })) {
    foreach ($dest in $targets) { '{0,-9} {1}' -f $plan[$dest], $dest }
    return
}

$held = [Collections.Generic.Stack[string]]::new()
try {
    foreach ($dest in $targets) {
        $parent = [IO.Path]::GetDirectoryName($dest)
        [void][IO.Directory]::CreateDirectory($parent)
        $guard = [IO.Path]::Combine($parent, '.ai-review.install-lock')
        try { [IO.File]::Open($guard, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None).Dispose() }
        catch { throw "Cannot acquire install lock: $guard" }
        $held.Push($guard)
    }
    foreach ($dest in $targets) { $plan[$dest] = Get-Action $dest }
    foreach ($dest in $targets) { Install-One $dest $plan[$dest] }
} finally {
    while ($held.Count) { [IO.File]::Delete($held.Pop()) }
}
