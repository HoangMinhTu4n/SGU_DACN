import {cn} from "@/shared/lib/utils"

export const StatusBadge = ({status} : {status: "online" | "offline"}) => {
    if (status === "offline") return null;
    return (
        <span title="Đang hoạt động" className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-background",
            "bg-status-online",
         )} />
    )
}
