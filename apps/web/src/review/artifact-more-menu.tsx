import {
  Copy01Icon,
  Download04Icon,
  ExternalLinkIcon,
  FullScreenIcon,
  Link01Icon,
  MoreHorizontalIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Popover } from "@base-ui/react/popover";
import { useRef, useState } from "react";
import { useCopy } from "./use-copy.ts";

/**
 * The ⋯ menu in the artifact header. `onDuplicate` resolves to an error message, or null on success.
 * One click keeps one idempotency key until it succeeds or the menu closes, so a retry replays it.
 */
export function ArtifactMoreMenu({
  disabled,
  download,
  onDuplicate,
  onFullScreen,
  onOpenRaw,
  opening,
  reviewLink,
}: {
  readonly disabled: boolean;
  readonly download: {readonly href: string; readonly title: string} | null;
  readonly onDuplicate: (idempotencyKey: string) => Promise<string | null>;
  readonly onFullScreen: () => void;
  readonly onOpenRaw: () => void;
  readonly opening: boolean;
  /** Null while no version is loaded. */
  readonly reviewLink: string | null;
}) {
  const {copiedTarget, copy, failure: copyFailure, reset: resetCopy} = useCopy<"review-link">();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const duplicate = async (): Promise<void> => {
    setPending(true);
    setFailure(null);
    idempotencyKey.current ??= crypto.randomUUID();
    const message = await onDuplicate(idempotencyKey.current);
    setPending(false);
    if (message === null) {
      idempotencyKey.current = null;
      setOpen(false);
    } else setFailure(message);
  };

  return (
    <Popover.Root
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) {
          setFailure(null);
          resetCopy();
          idempotencyKey.current = null;
        }
      }}
      open={open}
    >
      <Popover.Trigger
        render={(
          <button
            aria-label="More actions"
            className="as-icon-button"
            disabled={disabled}
            title="More actions"
            type="button"
          />
        )}
      >
        <HugeiconsIcon aria-hidden="true" icon={MoreHorizontalIcon} strokeWidth={1.8} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" className="as-share-positioner" sideOffset={8}>
          <Popover.Popup aria-label="More actions" className="as-more-menu">
            <button
              className="as-more-menu__item"
              disabled={reviewLink === null}
              onClick={() => {
                if (reviewLink !== null) {
                  void copy(reviewLink, "review-link", "Unable to copy the review link.");
                }
              }}
              type="button"
            >
              <HugeiconsIcon
                aria-hidden="true"
                icon={copiedTarget === "review-link" ? Tick02Icon : Link01Icon}
                strokeWidth={1.8}
              />
              <strong>{copiedTarget === "review-link" ? "Review link copied" : "Copy review link"}</strong>
            </button>
            <button
              className="as-more-menu__item"
              disabled={reviewLink === null || opening}
              onClick={() => {
                setOpen(false);
                onOpenRaw();
              }}
              type="button"
            >
              <HugeiconsIcon aria-hidden="true" icon={ExternalLinkIcon} strokeWidth={1.8} />
              <strong>Open raw artifact</strong>
            </button>
            {download === null ? null : (
              <a
                className="as-more-menu__item"
                download
                href={download.href}
                onClick={() => setOpen(false)}
                title={download.title}
              >
                <HugeiconsIcon aria-hidden="true" icon={Download04Icon} strokeWidth={1.8} />
                <strong>Download</strong>
              </a>
            )}
            <button
              aria-keyshortcuts="F"
              className="as-more-menu__item"
              disabled={reviewLink === null}
              onClick={() => {
                setOpen(false);
                onFullScreen();
              }}
              title="Full screen (F)"
              type="button"
            >
              <HugeiconsIcon aria-hidden="true" icon={FullScreenIcon} strokeWidth={1.8} />
              <strong>Full screen</strong>
            </button>
            <button
              aria-busy={pending}
              className="as-more-menu__item"
              disabled={pending}
              onClick={() => void duplicate()}
              type="button"
            >
              <HugeiconsIcon aria-hidden="true" icon={Copy01Icon} strokeWidth={1.8} />
              <span>
                <strong>Duplicate</strong>
                <small>A Private copy of the current version, owned by you, with its own history.</small>
              </span>
            </button>
            {failure === null && copyFailure === null
              ? null
              : <p className="as-share-message" data-tone="error" role="alert">{failure ?? copyFailure}</p>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
