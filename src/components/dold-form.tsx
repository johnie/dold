import { IconCopy, IconCheck, IconInfoCircle } from "@tabler/icons-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { api } from "@/client/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_TTL, MAX_MESSAGE_LENGTH, TTL_OPTIONS } from "@/constants";

const validateMessage = (message: string) => {
  if (message.length === 0) {
    return "Message is required";
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return `Message must be at most ${MAX_MESSAGE_LENGTH} characters`;
  }

  return null;
};

interface SecureLink {
  url: string;
  expiresIn: string;
}

const createLink = async (message: string, expirationTtl: number) => {
  const response = await api.encrypt.$post({
    json: { expirationTtl, message },
  });

  if (response.status !== 200) {
    throw new Error("Encryption failed");
  }

  const { id } = await response.json();

  return `${window.location.origin}/m/${id}`;
};

const ShareLink = ({
  link,
  onReset,
}: {
  link: SecureLink;
  onReset: () => void;
}) => {
  const [copied, setCopied] = useState(false);
  const resetTimeout = useRef<number>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(resetTimeout.current);
    },
    []
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
    } catch {
      toast.error("Could not copy the link. Copy it manually.");

      return;
    }

    setCopied(true);
    toast("Link copied to clipboard!");
    window.clearTimeout(resetTimeout.current);
    resetTimeout.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <div className="flex flex-col gap-4">
      <InputGroup>
        <InputGroupInput readOnly value={link.url} />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Copy link"
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              void handleCopy();
            }}
          >
            {copied ? (
              <IconCheck className="size-4" />
            ) : (
              <IconCopy className="size-4" />
            )}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <Badge variant="secondary">Expires in {link.expiresIn}</Badge>
      <Alert>
        <IconInfoCircle className="size-4" />
        <AlertDescription>
          This message can only be read once. After opening, it will be
          permanently deleted.
        </AlertDescription>
      </Alert>
      <Button variant="outline" onClick={onReset} className="w-full">
        Encrypt another message
      </Button>
    </div>
  );
};

const MessageForm = ({
  onSuccess,
}: {
  onSuccess: (link: SecureLink) => void;
}) => {
  const messageId = useId();
  const ttlId = useId();
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const ttlRef = useRef<HTMLSelectElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);

  const handleSubmit = async () => {
    const textarea = messageRef.current;
    const select = ttlRef.current;

    if (textarea === null || select === null || pending) {
      return;
    }

    setSubmitted(true);
    const message = textarea.value;
    const validationError = validateMessage(message);
    setError(validationError);

    if (validationError !== null) {
      textarea.focus();

      return;
    }

    const [{ label, value }] = select.selectedOptions;
    setPending(true);

    try {
      const url = await createLink(message, Number(value));
      onSuccess({ expiresIn: label, url });
      toast("Message encrypted successfully!");
    } catch {
      setPending(false);
      toast.error("Encryption failed. Please try again.");
    }
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={messageId} data-error={error !== null}>
          Message
        </Label>
        <Textarea
          id={messageId}
          ref={messageRef}
          readOnly={pending}
          aria-invalid={error !== null}
          aria-describedby={error === null ? undefined : `${messageId}-error`}
          placeholder="Enter your message"
          onChange={(event) => {
            if (submitted) {
              setError(validateMessage(event.currentTarget.value));
            }
          }}
        />
        {error !== null && (
          <p
            id={`${messageId}-error`}
            className="text-destructive text-sm"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor={ttlId}>Expires after</Label>
        <Select
          id={ttlId}
          ref={ttlRef}
          defaultValue={DEFAULT_TTL}
          disabled={pending}
        >
          {TTL_OPTIONS.map(({ label, value }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Encrypting…" : "Encrypt"}
      </Button>
    </form>
  );
};

export const DoldForm = () => {
  const [link, setLink] = useState<SecureLink | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {link === null
            ? "Encrypt your message with Dold"
            : "Your secure link"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {link === null ? (
          <MessageForm onSuccess={setLink} />
        ) : (
          <ShareLink
            link={link}
            onReset={() => {
              setLink(null);
            }}
          />
        )}
      </CardContent>
    </Card>
  );
};
