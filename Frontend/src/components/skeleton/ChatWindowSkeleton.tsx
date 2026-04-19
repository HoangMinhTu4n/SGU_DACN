import { Skeleton } from "@/components/ui/skeleton";
import { SidebarInset } from "@/components/ui/sidebar";

const messageRows = [
    { own: false, width: "w-56" },
    { own: true, width: "w-44" },
    { own: false, width: "w-64" },
    { own: true, width: "w-36" },
    { own: false, width: "w-48" },
];

export const ChatWindowSkeleton = () => {
    return (
        <SidebarInset className="flex flex-col h-full flex-1 overflow-hidden rounded-sm shadow-md">
            <header className="sticky top-0 z-10 px-4 py-2 flex items-center bg-background border-b border-border/50">
                <div className="p-2 w-full flex items-center gap-3">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-24" />
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <Skeleton className="size-8 rounded-md" />
                        <Skeleton className="size-8 rounded-md" />
                    </div>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto bg-primary-foreground p-4">
                <div className="flex flex-col gap-3">
                    {messageRows.map((row, index) => (
                        <div
                            key={`${row.width}-${index}`}
                            className={`flex ${row.own ? "justify-end" : "justify-start"}`}
                        >
                            <div className={`space-y-2 ${row.own ? "items-end" : "items-start"}`}>
                                <Skeleton className={`h-10 ${row.width} rounded-2xl`} />
                                {index % 2 === 0 && <Skeleton className={`h-3 ${row.own ? "w-10 ml-auto" : "w-10"}`} />}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex items-center gap-2 p-3 min-h-14 bg-background border-t border-border/50">
                <Skeleton className="size-9 rounded-md" />
                <Skeleton className="h-9 flex-1 rounded-md" />
                <Skeleton className="size-9 rounded-md" />
            </div>
        </SidebarInset>
    );
};