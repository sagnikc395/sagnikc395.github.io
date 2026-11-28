#!/usr/bin/env bash
#
# Scaffold a new blog post or project write-up with frontmatter that matches
# what src/lib/posts.ts and src/lib/projects.ts expect.
#
# Both indexes glob their directory, so a new file needs no registration
# anywhere else. A project's section (research / projects) is decided by the
# folder it is written to, so `kind` picks the folder.
#
#   scripts/new-post.sh blog <slug> [--title "..."] [--draft]
#   scripts/new-post.sh project <slug> [--kind research|projects]
#                                      [--title "..."] [--draft]
#
# The file is created ready to publish. `--draft` adds `draft: true`, which
# hides it from every index and its own page until you delete the line.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TODAY="$(date +%Y-%m-%d)"

usage() {
  sed -n '3,16p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

humanize() {
  printf '%s' "$1" |
    tr '_-' '  ' |
    awk '{ for (i = 1; i <= NF; i++) $i = toupper(substr($i, 1, 1)) substr($i, 2); print }'
}

section_of() {
  case "$1" in
    research) printf '/research' ;;
    projects) printf '/projects' ;;
  esac
}

type=""
slug=""
title=""
kind="projects"
draft=0

while [ $# -gt 0 ]; do
  case "$1" in
    -h | --help) usage 0 ;;
    --title | -t)
      [ $# -ge 2 ] || die "$1 needs a value"
      title="$2"
      shift 2
      ;;
    --kind | -k)
      [ $# -ge 2 ] || die "$1 needs a value"
      kind="$2"
      shift 2
      ;;
    --draft) draft=1; shift ;;
    -*) die "unknown flag: $1 (try --help)" ;;
    *)
      if [ -z "$type" ]; then
        type="$1"
      elif [ -z "$slug" ]; then
        slug="$1"
      else
        die "unexpected argument: $1"
      fi
      shift
      ;;
  esac
done

case "$type" in
  blog | post) type="blog" ;;
  project) type="project" ;;
  "") usage 1 ;;
  *) die "unknown type: $type (expected 'blog' or 'project')" ;;
esac

[ -n "$slug" ] || die "missing slug (try --help)"
[ -n "$title" ] || title="$(humanize "$slug")"

[[ "$slug" =~ ^[a-z0-9]+([_-][a-z0-9]+)*$ ]] ||
  die "slug must be lowercase letters, digits, hyphens or underscores: $slug"

if [ "$type" = "project" ]; then
  case "$kind" in
    research | projects) ;;
    *) die "kind must be research or projects: $kind" ;;
  esac
fi

if [ "$type" = "blog" ]; then
  dir="$ROOT/src/posts"
else
  dir="$ROOT/src/$kind"
fi
path="$dir/$slug.md"

[ -d "$dir" ] || die "missing directory: $dir"
if [ -e "$path" ]; then
  die "$path already exists; pick another slug or edit it directly"
fi

draft_line=""
if [ "$draft" = "1" ]; then
  draft_line="draft: true"
fi

if [ "$type" = "blog" ]; then
  {
    printf -- '---\n'
    printf 'title: "%s"\n' "$title"
    printf 'date: %s\n' "$TODAY"
    printf 'tags: [tag-one, tag-two]\n'
    [ -n "$draft_line" ] && printf '%s\n' "$draft_line"
    printf -- '---\n\n'
    printf 'Opening paragraph: what this post claims, in two or three sentences.\n\n'
    printf '## What I did\n\n'
    printf 'The setup, the method, and the numbers a reader would want to check.\n\n'
    printf '## What surprised me\n\n'
    printf 'The part that did not go the way the plan said it would.\n\n'
    printf '## What I would do differently\n\n'
    printf 'What you would change, and what is still open.\n'
  } >"$path"
else
  {
    printf -- '---\n'
    printf 'title: "%s"\n' "$title"
    printf 'date: %s\n' "$TODAY"
    case "$kind" in
      projects)
        printf 'lead: One or two sentences on what it does and what makes it hard.\n'
        printf 'topics: [topic-one, topic-two]\n'
        ;;
      research)
        printf 'lead: The question, the answer, and the evidence in one or two sentences.\n'
        printf 'venue: \n'
        printf 'topics: [topic-one, topic-two]\n'
        ;;
    esac
    printf 'image:\n'
    printf 'subimages:\n'
    [ -n "$draft_line" ] && printf '%s\n' "$draft_line"
    printf 'references:\n'
    printf '  - title: %s\n' "$slug"
    printf '    url: https://github.com/sagnikc395/%s\n' "$slug"
    printf '    author: Sagnik Chatterjee\n'
    printf -- '---\n\n'
    case "$kind" in
      projects)
        printf '## Why I built this\n\n'
        printf 'The problem, and what the obvious alternative was.\n\n'
        printf '## How it works\n\n'
        printf 'The design, and the one decision that shaped the rest of it.\n\n'
        printf '## What I would change\n\n'
        printf 'What broke, what is still missing, and what you would do next.\n'
        ;;
      research)
        printf '## The question\n\n'
        printf 'What you are trying to establish, and why it is not already known.\n\n'
        printf '## What I did\n\n'
        printf 'The setup, the baselines, and the metric.\n\n'
        printf '## What I found\n\n'
        printf 'The result, including the part that did not come out as expected.\n'
        ;;
    esac
  } >"$path"
fi

# Keep the new file clean against `npm run lint` without failing when the
# dependencies are not installed yet.
if [ -x "$ROOT/node_modules/.bin/prettier" ]; then
  "$ROOT/node_modules/.bin/prettier" --log-level warn --write "$path" >/dev/null
fi

if [ "$type" = "blog" ]; then
  url="/blog/$slug"
else
  url="$(section_of "$kind")/$slug"
fi

printf 'created %s\n' "${path#"$ROOT"/}"
printf 'url     %s\n' "$url"
if [ "$draft" = "1" ]; then
  printf 'hidden  draft: true, so it is not in any index and its page 404s.\n'
  printf '        Delete that line in the frontmatter to publish it.\n'
fi
