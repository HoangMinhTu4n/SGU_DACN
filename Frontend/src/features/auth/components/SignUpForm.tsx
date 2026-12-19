import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { PasswordInput } from "@/features/auth/components/PasswordInput";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { cn } from "@/shared/lib/utils";

const signUpSchema = z.object({
    firstname: z.string().trim().min(1, "Nhập tên của bạn."),
    lastname: z.string().trim().min(1, "Nhập họ của bạn."),
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, "Dùng 3–30 ký tự gồm chữ không dấu, số hoặc dấu gạch dưới."),
    email: z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ.")),
    password: z.string().min(6, "Mật khẩu cần ít nhất 6 ký tự."),
});

type SignUpValues = z.infer<typeof signUpSchema>;
type SignUpResponseError = { code?: string; details?: { fields?: string[] } };
const conflictMessages = { username: "Tên đăng nhập này đã được sử dụng.", email: "Email này đã được sử dụng." } as const;

export function SignUpForm({ className, ...props }: React.ComponentProps<"div">) {
    const signUp = useAuthStore((state) => state.signUp);
    const navigate = useNavigate();
    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } =
        useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) });

    const onSubmit = async ({ username, password, email, firstname, lastname }: SignUpValues) => {
        try {
            await signUp(username, password, email, firstname, lastname);
            void navigate("/signin", { replace: true, state: { username } });
        } catch (error) {
            if (isAxiosError<SignUpResponseError>(error) && error.response?.status === 409) {
                const conflictingFields = error.response.data?.details?.fields;
                const fields = (["username", "email"] as const).filter((field) => conflictingFields?.includes(field));
                if (fields.length) {
                    fields.forEach((field, index) =>
                        setError(field, { type: "server", message: conflictMessages[field] }, { shouldFocus: index === 0 }),
                    );
                    return;
                }
                setError("root", { message: "Tên đăng nhập hoặc email đã được sử dụng. Kiểm tra lại hai trường này." });
                return;
            }
            setError("root", { message: "Chưa tạo được tài khoản. Vui lòng thử lại." });
        }
    };

    const renderField = (name: Exclude<keyof SignUpValues, "password">, label: string, autoComplete: string) => (
        <div className="min-w-0 space-y-1.5">
            <Label htmlFor={name}>{label}</Label>
            <Input id={name} type={name === "email" ? "email" : "text"} className="h-10" autoComplete={autoComplete} readOnly={isSubmitting}
                aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? name + "-error" : undefined}
                {...register(name)} />
            {errors[name] && <p id={name + "-error"} role="alert" className="text-sm text-destructive">{errors[name].message}</p>}
        </div>
    );

    return (
        <div className={cn("w-full", className)} {...props}>
            <Card className="overflow-hidden border border-border bg-background p-0 shadow-none ring-0">
                <CardContent className="grid p-0 md:grid-cols-2">
                    <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}
                        className="flex flex-col gap-4 px-4 py-6 sm:px-7 md:px-8">
                        <div className="space-y-2">
                            <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold">
                                <img src="/logo.svg" alt="" className="size-7" />JoyChat
                            </Link>
                            <h1 className="text-2xl font-semibold tracking-tight">Tạo tài khoản</h1>
                            <p className="text-sm text-muted-foreground">Tạo tài khoản để tìm bạn và bắt đầu trò chuyện.</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            {renderField("lastname", "Họ", "family-name")}
                            {renderField("firstname", "Tên", "given-name")}
                        </div>
                        {renderField("username", "Tên đăng nhập", "username")}
                        {renderField("email", "Email", "email")}
                        <div className="space-y-1.5">
                            <Label htmlFor="password">Mật khẩu</Label>
                            <PasswordInput id="password" autoComplete="new-password" readOnly={isSubmitting} aria-invalid={Boolean(errors.password)}
                                aria-describedby="signup-password-hint" {...register("password")} />
                            <p id="signup-password-hint" role={errors.password ? "alert" : undefined}
                                className={cn("text-sm", errors.password ? "text-destructive" : "text-muted-foreground")}>
                                {errors.password?.message ?? "Ít nhất 6 ký tự."}
                            </p>
                        </div>
                        {errors.root?.message && (
                            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{errors.root.message}</p>
                        )}
                        <Button type="submit" size="lg" disabled={isSubmitting}>
                            {isSubmitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
                        </Button>
                        <p className="text-center text-sm text-muted-foreground">
                            Đã có tài khoản? <Link to="/signin" className="font-medium text-primary underline-offset-4 hover:underline">Đăng nhập</Link>
                        </p>
                    </form>
                    <div className="hidden items-center justify-center bg-secondary/60 p-6 md:flex">
                        <img src="/placeholderSignUp.png" alt="" className="h-auto w-full object-contain" />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
