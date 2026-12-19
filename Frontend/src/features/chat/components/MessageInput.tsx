import { lazy, Suspense, useRef, type ChangeEvent, type FormEvent } from "react";
import { FileText, LoaderCircle, Paperclip, Send, X } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import type { Conversation } from "@/shared/types/chat";
import { ALLOWED_FILE_TYPES, FILE_ACCEPT, MAX_FILE_SIZE } from "@/shared/lib/constants";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";

const EmojiPicker = lazy(() => import("@/features/chat/components/EmojiPicker").then((module) => ({ default: module.EmojiPicker })));

export interface MessageDraft {
    text: string;
    file: File | null;
    pending: boolean;
    uploadProgress?: number | null;
    error: string;
}

interface MessageInputProps {
    selectedConvo: Conversation;
    canMessage: boolean;
    draft: MessageDraft;
    updateDraft: (update: (previous: MessageDraft) => MessageDraft) => void;
}

export const MessageInput = ({ selectedConvo, canMessage, draft, updateDraft }: MessageInputProps) => {
    const user = useAuthStore((state) => state.user);
    const { sendPrivateMessage, sendGroupMessage, sendPrivateFile, sendGroupFile } = useChatStore();
    const fileInput = useRef<HTMLInputElement>(null);
    const { text, file, pending, error } = draft;
    const id = selectedConvo._id;
    const recipient = selectedConvo.participants.find((member) => member.user._id !== user?._id)?.user;
    const isPrivate = selectedConvo.type === "private";

    const send = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!canMessage || pending || (!text.trim() && !file)) return;
        if (isPrivate && !recipient) return;

        updateDraft((previous) => ({ ...previous, pending: true, uploadProgress: 0, error: "" }));
        try {
            if (file) {
                const onProgress = (percent: number | null) => updateDraft((previous) => ({ ...previous, uploadProgress: percent }));
                if (isPrivate && recipient) await sendPrivateFile(recipient._id, file, id, text, onProgress);
                else await sendGroupFile(id, file, text, onProgress);
            } else {
                const message = isPrivate && recipient
                    ? await sendPrivateMessage(recipient._id, text, undefined, id)
                    : await sendGroupMessage(id, text);
                if (!message) throw new Error("Không nhận được xác nhận gửi.");
            }

            updateDraft((previous) => ({
                ...previous,
                text: previous.text === text ? "" : previous.text,
                file: previous.file === file ? null : previous.file,
                pending: false,
            }));
        } catch {
            updateDraft((previous) => ({
                ...previous,
                pending: false,
                error: file ? "Không gửi được tệp. Hãy thử lại." : "Không gửi được tin nhắn. Hãy thử lại.",
            }));
        }
    };

    const pickFile = (event: ChangeEvent<HTMLInputElement>) => {
        const attachment = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!attachment) return;

        if (attachment.size > MAX_FILE_SIZE || !ALLOWED_FILE_TYPES.has(attachment.type)) {
            const message = attachment.size > MAX_FILE_SIZE ? "Tệp vượt quá 25 MB." : "Chỉ hỗ trợ ảnh, video, PDF, DOC và DOCX.";
            updateDraft((previous) => ({ ...previous, error: message }));
            return;
        }
        updateDraft((previous) => ({ ...previous, file: attachment, error: "" }));
    };

    if (!user) return null;

    if (!canMessage) {
        return (
            <div className="border-t border-border bg-background px-4 py-4 text-center text-sm text-muted-foreground">
                Bạn chưa thể nhắn tin trong hội thoại này.
            </div>
        );
    }

    return (
        <form onSubmit={(event) => void send(event)}
            className="shrink-0 border-t border-border bg-background px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-5">
            {file && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                    <FileText className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={pending} aria-label="Bỏ tệp đính kèm"
                        onClick={() => updateDraft((previous) => ({ ...previous, file: null, error: "" }))}>
                        <X />
                    </Button>
                </div>
            )}
            {file && pending && (
                <div className="mb-2 text-xs text-muted-foreground" role="status" aria-live="polite">
                    <p>{draft.uploadProgress === 100 ? "Đã tải lên máy chủ, đang xử lý tệp..." : `Đang tải tệp lên${draft.uploadProgress == null ? "..." : `: ${draft.uploadProgress}%`}`}</p>
                </div>
            )}
            {error && <p role="alert" className="mb-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <div className="flex items-end gap-1 sm:gap-2">
                <input ref={fileInput} type="file" hidden accept={FILE_ACCEPT} onChange={pickFile} />
                <Button type="button" variant="ghost" size="icon-lg" aria-label="Đính kèm tệp" title="Đính kèm tệp"
                    disabled={pending} onClick={() => fileInput.current?.click()}>
                    <Paperclip />
                </Button>
                <div className="relative min-w-0 flex-1">
                    <Textarea rows={1} value={text} aria-label="Soạn tin nhắn" placeholder="Soạn tin nhắn..."
                        className="block max-h-32 min-h-10 resize-none rounded-xl bg-muted/55 py-2.5 pr-10 leading-5"
                        onChange={(event) => {
                            const value = event.currentTarget.value;
                            updateDraft((previous) => ({ ...previous, text: value, error: "" }));
                        }}
                        onKeyDown={(event) => {
                            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
                            event.preventDefault();
                            event.currentTarget.form?.requestSubmit();
                        }}
                    />
                    <div className="absolute right-0.5 bottom-0.5">
                        <Suspense fallback={null}>
                            <EmojiPicker onChange={(emoji) => updateDraft((previous) => ({ ...previous, text: previous.text + emoji }))} />
                        </Suspense>
                    </div>
                </div>
                <Button type="submit" size="icon-lg" className="rounded-xl" aria-label={pending ? "Đang gửi tin nhắn" : "Gửi tin nhắn"}
                    title="Gửi tin nhắn" disabled={pending || (!text.trim() && !file)}>
                    {pending ? <LoaderCircle className="animate-spin" /> : <Send />}
                </Button>
            </div>
        </form>
    );
};
