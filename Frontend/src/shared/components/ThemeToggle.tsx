import { Moon, Sun } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Switch } from "@/shared/ui/switch";
import { useThemeStore } from "@/shared/store/useThemeStore";
import { cn } from "@/shared/lib/utils";

interface ThemeToggleProps {
    id?: string;
    ariaLabel?: string;
    compact?: boolean;
    className?: string;
    iconClassName?: string;
    switchClassName?: string;
}

export const ThemeToggle = ({
    id,
    ariaLabel,
    compact,
    className,
    iconClassName,
    switchClassName,
}: ThemeToggleProps) => {
    const { isDarkMode, toggleTheme } = useThemeStore();

    if (compact) {
        return <Button type="button" variant="ghost" size="icon-lg" onClick={toggleTheme}
            aria-label={ariaLabel ?? "Chế độ tối"} aria-pressed={isDarkMode} title="Chế độ tối">
            {isDarkMode ? <Sun /> : <Moon />}
        </Button>;
    }

    return (
        <div className={cn("flex items-center gap-2", className)}>
            <Sun className={cn("size-4", iconClassName)} />
            <Switch
                id={id}
                aria-label={ariaLabel}
                checked={isDarkMode}
                onCheckedChange={toggleTheme}
                className={switchClassName}
            />
            <Moon className={cn("size-4", iconClassName)} />
        </div>
    );
};
