import { Users } from "lucide-react";

interface EmptyStateProps {
    title: string;
}

export const EmptyState = ({ title }: EmptyStateProps) => (
    <div className="text-center py-8 text-muted-foreground">
        <Users className="size-12 mx-auto mb-3 opacity-50" />
        {title}
    </div>
);
