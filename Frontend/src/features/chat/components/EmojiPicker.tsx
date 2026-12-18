import { useThemeStore } from "@/shared/store/useThemeStore";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Smile } from "lucide-react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import vi from "@emoji-mart/data/i18n/vi.json";
import { Button } from "@/shared/ui/button";

interface EmojiPickerProps {
    onChange: (value: string) => void;
}

export const EmojiPicker = ({ onChange }: EmojiPickerProps) => {
    const { isDarkMode} = useThemeStore();
    return (
        <Popover>
            <PopoverTrigger render={<Button type="button" variant="ghost" size="icon-sm" />} aria-label="Chọn emoji">
                <Smile className="size-4" />
            </PopoverTrigger>

            <PopoverContent side="top" align="end" sideOffset={12} className="w-auto max-w-[calc(100vw-1rem)] overflow-x-auto border-none bg-transparent p-0 shadow-none">
                <Picker theme={isDarkMode ? "dark" : "light"}
                        data={data}
                        i18n={vi}
                        dynamicWidth
                        onEmojiSelect={(emoji: unknown) => {
                            const native = (emoji as { native?: string })?.native;
                            if (native) onChange(native);
                        }}
                        emojiSize={24}
                />
            </PopoverContent>
        </Popover>
    )
}