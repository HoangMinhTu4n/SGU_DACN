import { useEffect, useRef, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { FriendPerson } from "@/features/friends/components/FriendPerson";
import type { Friend } from "@/shared/types/user";
import { Button } from "@/shared/ui/button";
import { DialogFooter } from "@/shared/ui/dialog";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";

interface SendRequestProps {
    person: Friend;
    pending: boolean;
    error: string;
    onSubmit: (message: string) => Promise<void>;
    onBack: () => void;
}

export const SendFriendRequestForm = ({ person, pending, error, onSubmit, onBack }: SendRequestProps) => {
    const messageRef = useRef<HTMLTextAreaElement>(null);
    const [message, setMessage] = useState("");

    useEffect(() => {
        messageRef.current?.focus();
    }, []);

    useEffect(() => {
        if (error && !pending) messageRef.current?.focus();
    }, [error, pending]);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!pending) void onSubmit(message.trim());
    };

    return (
        <form onSubmit={submit} className="min-w-0 space-y-4">
            <div className="rounded-xl border border-border bg-muted/45 px-3 py-2.5">
                <FriendPerson person={person} />
            </div>
            <div className="space-y-2">
                <Label htmlFor="friend-request-message">Lời nhắn <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
                <Textarea ref={messageRef} id="friend-request-message" value={message} rows={3} maxLength={300} readOnly={pending} aria-busy={pending}
                    placeholder="Chào bạn, mình muốn kết bạn với bạn!"
                    onChange={(event) => setMessage(event.currentTarget.value)}
                    aria-describedby="friend-request-length" />
                <p id="friend-request-length" className="text-right text-xs tabular-nums text-muted-foreground">{message.length}/300</p>
            </div>
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <DialogFooter>
                <Button type="button" variant="outline" disabled={pending} onClick={onBack}>Quay lại</Button>
                <Button type="submit" disabled={pending}><UserPlus />{pending ? "Đang gửi…" : "Gửi lời mời"}</Button>
            </DialogFooter>
        </form>
    );
};
