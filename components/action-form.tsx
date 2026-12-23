"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps
} from "react";
import { unstable_rethrow } from "next/navigation";
import { ErrorMessage } from "@/components/error-message";
import type { FormError } from "@/lib/form-error";

const FormErrorContext = createContext<FormError | null>(null);

/**
 * Form for server actions that return a problem instead of redirecting to an
 * error page, so everything typed stays in place when a save is rejected or
 * the connection drops. Pair each field that can be rejected with FieldError.
 */
export function ActionForm({
  action,
  onRedirect,
  children,
  ...props
}: Omit<ComponentProps<"form">, "action" | "ref"> & {
  action: (
    previous: FormError | null,
    formData: FormData
  ) => Promise<FormError | null>;
  /** Called with Next's redirect digest, which holds the destination path. */
  onRedirect?: (digest: string) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const [fixed, setFixed] = useState<FormError | null>(null);
  const [result, formAction] = useActionState(
    async (previous: FormError | null, formData: FormData) => {
      try {
        return await action(previous, formData);
      } catch (error) {
        const digest = (error as { digest?: unknown } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
          onRedirect?.(digest);
        }
        unstable_rethrow(error);
        return {
          message:
            "Could not confirm this was saved. Check your connection, then try again."
        };
      }
    },
    null
  );
  const error = result === fixed ? null : result;

  useEffect(() => {
    // React resets a form after its action finishes, even when it failed. It
    // ignores its own onReset prop while doing so, hence the native listener.
    const form = formRef.current;
    const keepValues = (event: Event) => event.preventDefault();
    form?.addEventListener("reset", keepValues);
    return () => form?.removeEventListener("reset", keepValues);
  }, []);

  useEffect(() => {
    if (!result) return;

    const field = result.field
      ? formRef.current?.elements.namedItem(result.field)
      : null;
    const target = field instanceof HTMLElement ? field : messageRef.current;
    if (!target) return;

    if (target instanceof HTMLInputElement && target.type === "password") {
      target.value = "";
    }
    const details = target.closest("details");
    if (details) details.open = true;
    target.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
  }, [result]);

  return (
    <form
      {...props}
      ref={formRef}
      action={formAction}
      onInput={(event) => {
        const { name } = event.target as HTMLInputElement;
        if (result?.field && result.field === name) setFixed(result);
      }}
    >
      {error && !error.field ? (
        <div ref={messageRef} tabIndex={-1} className="outline-none">
          <ErrorMessage>{error.message}</ErrorMessage>
        </div>
      ) : null}
      <FormErrorContext.Provider value={error}>
        {children}
      </FormErrorContext.Provider>
    </form>
  );
}

/** Shows the problem with one field. Its id is `<name>-error`. */
export function FieldError({ name }: { name: string }) {
  const error = useContext(FormErrorContext);

  return error?.field === name ? (
    <ErrorMessage id={`${name}-error`} className="mb-0">
      {error.message}
    </ErrorMessage>
  ) : null;
}
