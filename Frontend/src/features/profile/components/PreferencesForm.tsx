import { ThemeToggle } from "@/shared/components/ThemeToggle";
import { Label } from "@/shared/ui/label";

export const PreferencesForm = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 sm:p-4">
        <Label htmlFor="profile-theme-toggle" className="font-medium">Chế độ tối</Label>
        <ThemeToggle id="profile-theme-toggle" iconClassName="text-muted-foreground" />
    </div>
);
