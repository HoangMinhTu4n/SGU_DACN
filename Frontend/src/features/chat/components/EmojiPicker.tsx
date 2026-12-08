import { useThemeStore } from "@/shared/store/useThemeStore";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Smile } from "lucide-react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";

interface EmojiPickerProps {
    onChange: (value: string) => void;
}

export const EmojiPicker = ({ onChange }: EmojiPickerProps) => {
    const { isDarkMode} = useThemeStore();
    return (
        <Popover>
            <PopoverTrigger className="cursor-pointer">
                <Smile className="size-4" />
            </PopoverTrigger>

            <PopoverContent side="right" sideOffset={40} className="bg-transparent border-none shadow-none drop-shadow-none mb-12">
                <Picker theme={isDarkMode ? "dark" : "light"}
                        data={data}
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