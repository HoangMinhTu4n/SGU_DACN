import { Moon, Sun } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useThemeStore } from "@/stores/useThemeStore";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
    id?: string;
    className?: string;
    iconClassName?: string;
    switchClassName?: string;
}

export const ThemeToggle = ({
    id,
    className,
    iconClassName,
    switchClassName,
}: ThemeToggleProps) => {
    const { isDarkMode, toggleTheme } = useThemeStore();

    return (
        <div className={cn("flex items-center gap-2", className)}>
            <Sun className={cn("size-4", iconClassName)} />
            <Switch
                id={id}
                checked={isDarkMode}
                onCheckedChange={toggleTheme}
                className={switchClassName}
            />
            <Moon className={cn("size-4", iconClassName)} />
        </div>
    );
};
