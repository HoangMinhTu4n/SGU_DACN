import { Skeleton } from "@/components/ui/skeleton";

const skeletonItems = [
    { title: "w-32", subtitle: "w-44", time: "w-10" },
    { title: "w-28", subtitle: "w-36", time: "w-12" },
    { title: "w-40", subtitle: "w-32", time: "w-9" },
    { title: "w-24", subtitle: "w-40", time: "w-11" },
];

export const ConversationSkeleton = () => {
    return (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {skeletonItems.map((item, index) => (
                <div key={`${item.title}-${index}`} className="rounded-xl border border-border/40 bg-background/70 p-3">
                    <div className="flex items-center gap-3">
                        <Skeleton className="size-10 rounded-full" />

                        <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <Skeleton className={`h-4 ${item.title}`} />
                                <Skeleton className={`h-3 ${item.time}`} />
                            </div>

                            <Skeleton className={`h-3 ${item.subtitle}`} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};