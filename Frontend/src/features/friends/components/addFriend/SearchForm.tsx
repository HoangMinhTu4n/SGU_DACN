import type { FormEvent, Ref } from "react";
import { Search } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

interface SearchFormProps {
    inputRef?: Ref<HTMLInputElement>;
    query: string;
    pending: boolean;
    onChange: (value: string) => void;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export const SearchForm = ({ inputRef, query, pending, onChange, onSubmit }: SearchFormProps) => (
    <form onSubmit={onSubmit} className="space-y-2">
        <Label htmlFor="friend-search">Tên hoặc tên đăng nhập</Label>
        <div className="flex gap-2">
            <Input ref={inputRef} id="friend-search" type="search" value={query} className="h-10" autoComplete="off" maxLength={80}
                placeholder="VD: Minh hoặc @minh" readOnly={pending} aria-busy={pending}
                onChange={(event) => onChange(event.currentTarget.value)} />
            <Button type="submit" size="lg" disabled={pending || query.trim().replace(/^@/, "").trim().length < 2}>
                <Search className="hidden sm:block" />
                {pending ? "Đang tìm…" : "Tìm"}
            </Button>
        </div>
    </form>
);
