# Connect AI agents with MCP

Artifact Server exposes one MCP endpoint at `POST /mcp`. MCP uses the same product operations and permissions as the CLI and HTTP API.

## Connect a local client

Run the automatic connection command:

```sh
artifactserver connect
```

If more than one supported client is installed, select one client:

```sh
artifactserver connect codex
artifactserver connect claude
artifactserver connect cursor
artifactserver connect vscode
```

Inspect or remove a managed connection:

```sh
artifactserver doctor codex
artifactserver disconnect codex
```

The command registers a local stdio bridge. The bridge starts or locates the local service and handles its private credential.

The credential does not appear in client configuration, command output, or startup logs.

## Connect to a team server

Add the exact MCP address to the client:

```text
https://artifacts.example.com/mcp
```

The client opens the configured identity provider. Complete browser authorization, then return to the client.

The access token is valid for that exact `/mcp` resource. A token for another installation or application resource does not qualify.

## Publish from an agent

MCP sends metadata, small results, and bounded text edits. Artifact files use the staged upload API.

An agent uses this sequence:

1. Call `artifact_capabilities` to read limits and available features.
2. Call `artifact_create_upload` with each path, size, media type, and SHA-256 fingerprint.
3. Upload each file to its returned opaque upload URL.
4. Call `artifact_commit_upload` with the publication target and idempotency key.

When the agent publishes a new version, it first reads the current version ID. It sends that ID as `expectedCurrentVersionId`.

Pass `baseArtifactId` to `artifact_create_upload` when publishing a new version. Declared files whose SHA-256 and size match a file in any version of that artifact come back in `alreadyStored` and need no upload; `files` lists only the uploads still needed. The caller must be allowed to publish to the base artifact.

Review opens every artifact in View mode, the page exactly as published. To send a reviewer straight to Comment mode, add `&mode=comment` to `links.review`. See [Review mode](./review-mode.md).

## Use the publication result

Every successful publication returns structured data and a short text summary with the artifact ID, the version ID, and the links. A call with invalid arguments fails with what is wrong and the list of parameters the tool takes.

```json
{
  "links": {
    "review": "https://artifacts.example.com/a/6NzQ1bVtJ9wKpXe3rLm2hA?v=1xYb2Q4rT8mNcK0pLs7dEf",
    "artifact": "https://artifacts.example.com/artifacts/art_example",
    "version": "https://ver-example.content.example.com/"
  }
}
```

The server instructions tell the agent to share `links.review` first. This link opens the exact version full screen with comments.

`links.artifact` follows the current version. `links.version` opens the immutable raw artifact without the Artifact Server interface.

The agent must not place bootstrap URLs, access tokens, or credentials in chat.

Read operations use the same link roles. `artifact_get.current.links.review`
opens the current exact version in full-screen Review, and
`artifact_get.links.review` is the Review link that always opens the latest
version. `artifact_open.reviewUrl`
opens the selected exact version in Review, while `artifact_open.browserUrl`
opens its raw immutable content. Agents should hand people the Review URL.

## Publication warnings

Upload commits and edits return `warnings`, which never fail a publication. `missing_reference` names a relative link or image in an HTML or Markdown file that matches no file in the version. `blocked_host` names a script or stylesheet URL whose host the Review frame does not allow. Pages that embed objects add `diagram_refused` (a Markdown Mermaid fence using a construct the renderer refuses, named in the warning, or a `.mmd` file over the size limit) and `embed_runtime_missing` (an HTML file with `<as-embed>` and no `/.artifactserver/embed.js` script); an `<as-embed src>` naming no file is a `missing_reference`. At most 50 warnings are returned, from at most 4 MiB of HTML, Markdown, and Mermaid.

## Embed tables and diagrams

An HTML entry embeds a CSV table or a Mermaid diagram with `<as-embed src="relative path" title="optional"></as-embed>` and loads the runtime once with `<script src="/.artifactserver/embed.js"></script>`. `*.csv` is a read-only table and `*.mmd` a diagram; change them with `artifact_edit`. A comment inside an embed is recorded on the embedded file, and `target.embed` on `comment_list` and `comment_get` gives its `src` and the table `cell` (such as `B4`) or the diagram `element`. `dispatch_inbox` bundles show the embedded file as the item's path and add a `Cell:` or `Diagram element:` line. See `skills/artifact-server/references/embeds.md`.

## Edit text files of an artifact

`artifact_edit` creates a new version from the artifact's current version without uploading anything. It applies operations in order, all or nothing:

| Operation | Effect |
| --- | --- |
| `replace` `{path, edits: [{oldText, newText}]}` | Each `oldText` must occur exactly once in the file at that point. |
| `write` `{path, text, mediaType?}` | Creates or overwrites a text file. The media type defaults from the extension. |
| `delete` `{path}` | Removes a file. |
| `rename` `{from, to}` | Moves a file and keeps its bytes and media type. |

Only UTF-8 files with text media types are edited, each at most 1 MiB, with at most 256 KiB of text in one call. Untouched files keep their stored bytes, including byte order marks and line endings. Pass the current version ID as `expectedCurrentVersionId`; a stale ID fails with `PUBLISH_CONFLICT` naming the current version. The result carries the new version, its links, and `changes` (`path`, `change`, `size`).

HTTP clients call `POST /api/v1/artifacts/:artifactId/edits?projectId=…` with an `Idempotency-Key` header and `{expectedCurrentVersionId, operations}`.

## Tool groups

| Group | Tools |
| --- | --- |
| Discovery | `artifact_capabilities` |
| Projects | `project_list`, `project_create`, `project_rename`, `project_archive`, `project_unarchive` |
| Artifacts | `artifact_list`, `artifact_get`, `artifact_open`, `artifact_read_file`, `artifact_version_list`, `artifact_diff` |
| Publication | `artifact_create_upload`, `artifact_commit_upload`, `artifact_edit` |
| Management | `artifact_set_visibility`, `artifact_set_tags`, `artifact_restore_version`, `artifact_delete` |
| Comments | `comment_list`, `comment_get`, `comment_create`, `comment_reply`, `comment_update`, `comment_resolve`, `comment_delete` |
| Voice | `voice_say` |

A client connected through OAuth by a plain member can list projects but not create, rename, or archive them. Those tools need a key with `project:manage`, which an administrator's OAuth client carries.

`artifact_set_visibility` sets an artifact's sharing level to `private`, `account_required` (Members) or `public_link`. New artifacts are `private`, and `artifact_capabilities` reports `sharing.default: "private"`. Only the owner raises the level; an administrator can lower it. A caller that cannot read an artifact receives `ARTIFACT_NOT_FOUND`, and `artifact_list` returns only the caller's own artifacts. While public links are off (set by an administrator or by `ARTIFACT_SERVER_PUBLIC_LINKS_ENABLED=false`), raising to `public_link` or publishing at `public_link` fails with `PUBLIC_LINKS_DISABLED`, and `artifact_capabilities` omits `public_link` from `sharing.modes`.

`voice_say` speaks one sentence of 1 to 500 characters to the caller's own user through a connected habla listener (see [Voice listener](./agent-bridge-protocol.md#voice-listener)). Its description asks the agent to write for the ear: plain words, no identifiers, versions, paths or code names. It answers `queued: false` and stores nothing when no listener of the caller is connected. The listener's API key must be issued for the member, bound to their member id: a service key registers a `svc_…` principal, which that member's `voice_say` never matches.

Each `comment_list` and `comment_get` thread carries `target`: `quote`, the text the reviewer selected, and `element`, the page element a pinpoint comment names (tag, id, classes, selector, path, and nearby landmark and heading), when the anchor has them. `dispatch_inbox` prints the same element lines in each bundle item.

Linked-artifact tools appear only when the deployment enables linked artifacts.

## Install the Artifact Server skill

Install the portable Agent Skill:

```sh
npx skills add ackstorm/artifact-server
```

The skill routes artifact work and explicit server-administration work to separate internal instructions. It uses the CLI for files on the developer machine and MCP for server data and agent-held context.

In clients that expose installed skills as slash commands, publish finished work with a request such as:

```text
/artifact-server upload that HTML design doc
```

The agent returns the full-screen review link first so the recipient can view and comment on the exact version.

Read the [MCP product baseline](../project/spec/artifact-server-mcp-baseline.md) for the protocol and authorization contracts.
