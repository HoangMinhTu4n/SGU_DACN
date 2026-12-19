import { useEffect, useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { UserPlus } from "lucide-react";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { FriendPerson } from "@/features/friends/components/FriendPerson";
import { SearchForm } from "@/features/friends/components/addFriend/SearchForm";
import { SendFriendRequestForm } from "@/features/friends/components/addFriend/SendFriendRequestForm";
import { friendService } from "@/features/friends/services/friendService";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import type { Friend } from "@/shared/types/user";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";

const FriendSearch = ({ onClose }: { onClose: () => void }) => {
    const { friends, sentList, receivedList, addFriend } = useFriendStore();
    const searchInputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<Friend[] | null>(null);
    const [selected, setSelected] = useState<Friend | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!selected) searchInputRef.current?.focus();
    }, [selected]);

    const findPeople = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending || query.trim().replace(/^@/, "").trim().length < 2) return;
        setPending(true);
        setError("");
        setResults(null);
        try {
            setResults(await friendService.searchPeople(query.trim()));
        } catch {
            setError("Chưa tìm được người dùng. Vui lòng thử lại.");
        } finally {
            setPending(false);
            searchInputRef.current?.focus();
        }
    };

    const send = async (message: string) => {
        if (!selected || pending) return;
        setPending(true);
        setError("");
        try {
            await addFriend(selected._id, message);
            setSelected(null);
        } catch (error) {
            const response = isAxiosError<{ message?: string }>(error) ? error.response : undefined;
            const message = response && response.status < 500 ? response.data?.message : undefined;
            setError(message || "Chưa gửi được lời mời kết bạn. Vui lòng thử lại.");
        } finally {
            setPending(false);
        }
    };

    const startConversation = async (person: Friend) => {
        setPending(true);
        await useChatStore.getState().createConversation("private", "", [person._id]);
        const state = useChatStore.getState();
        const conversation = state.conversations.find(({ _id }) => _id === state.activeConversationId);
        if (conversation?.type === "private" && conversation.participants.some(({ user }) => user._id === person._id)) {
            onClose();
        } else {
            setError("Chưa mở được hội thoại. Vui lòng thử lại.");
        }
        setPending(false);
    };

    if (selected) {
        return <SendFriendRequestForm person={selected} pending={pending} error={error} onSubmit={send}
            onBack={() => { setSelected(null); setError(""); }} />;
    }

    return (
        <div className="min-w-0 space-y-4">
            <SearchForm inputRef={searchInputRef} query={query} pending={pending} onSubmit={(event) => void findPeople(event)}
                onChange={(value) => { setQuery(value); setResults(null); setError(""); }} />
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {results?.length === 0 && <p role="status" className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Không tìm thấy người phù hợp.</p>}
            {results && results.length > 0 && <p role="status" className="text-sm text-muted-foreground">Tìm thấy {results.length} người phù hợp.</p>}
            {results && results.length > 0 && (
                <ul className="beautiful-scrollbar max-h-[42dvh] space-y-2 overflow-y-auto px-1">
                    {results.map((person) => {
                        const isFriend = friends.some(({ _id }) => _id === person._id);
                        const sent = sentList.some(({ to }) => to?._id === person._id);
                        const received = receivedList.some(({ from }) => from?._id === person._id);
                        return (
                            <li key={person._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2.5">
                                <div className="min-w-0 flex-1"><FriendPerson person={person} /></div>
                                {isFriend ? (
                                    <Button size="sm" variant="outline" disabled={pending} onClick={() => void startConversation(person)}
                                        aria-label={`Nhắn tin cho ${person.displayName}`}>Nhắn tin</Button>
                                ) : sent || received ? (
                                    <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{sent ? "Đã gửi lời mời" : "Đã gửi lời mời cho bạn"}</span>
                                ) : (
                                    <Button size="sm" variant="secondary" disabled={pending} aria-label={`Kết bạn với ${person.displayName}`}
                                        onClick={() => { setSelected(person); setError(""); }}>Kết bạn</Button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export const AddFriendModal = ({ open, onOpenChange }: { open: boolean; onOpenChange: (nextOpen: boolean) => void }) => {
    const { getFriendList, getAllFriendRequest } = useFriendStore();

    useEffect(() => {
        if (open) void Promise.all([getFriendList(), getAllFriendRequest()]);
    }, [open, getFriendList, getAllFriendRequest]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger render={<Button type="button" variant="ghost" size="icon-lg" />}
                aria-label="Thêm bạn bè" title="Thêm bạn bè">
                <UserPlus />
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold">Tìm bạn</DialogTitle>
                </DialogHeader>
                {open && <FriendSearch onClose={() => onOpenChange(false)} />}
            </DialogContent>
        </Dialog>
    );
};
