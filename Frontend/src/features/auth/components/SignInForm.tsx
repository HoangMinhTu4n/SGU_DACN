import { PasswordInput } from "@/features/auth/components/PasswordInput";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "@/shared/ui/label";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Link, useLocation, useNavigate } from "react-router-dom";

const signInSchema = z.object({
  username: z.string().min(3, "Tên đăng nhập phải có ít nhất 3 ký tự"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

type SignInFormValues = z.infer<typeof signInSchema>;

export function SignInForm({ className, ...props }: React.ComponentProps<"div">) {
  const { signIn } = useAuthStore();
  const navigate = useNavigate();
  const navigationState = useLocation().state as { from?: string; username?: unknown } | null;
  const { register, handleSubmit, formState: { errors, isSubmitting }, } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: typeof navigationState?.username === "string" ? navigationState.username : "" },
  });

  const onSubmit = async (data: SignInFormValues) => {
    const { username, password } = data;

    // Chỉ chuyển hướng khi đăng nhập thực sự thành công.
    await signIn(username, password);
    if (!useAuthStore.getState().accessToken) return;

    const from = navigationState?.from ?? "/";
    void navigate(from, { replace: true });
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0 border-border">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
            <div className="flex flex-col gap-6">
              {/* header - logo */}
              <div className="flex flex-col items-center text-center gap-2">
                <Link
                  to="/"
                  className="mx-auto block w-fit text-center"
                >
                  <img
                    src="/logo.svg"
                    alt="JoyChat — trang chủ"
                  />
                </Link>

                <h1 className="text-2xl font-bold">Chào mừng trở lại JoyChat</h1>
                <p className="text-muted-foreground text-balance">
                  Chào mừng bạn! Hãy đăng nhập để tiếp tục!
                </p>
              </div>

              {/* username */}
              <div className="flex flex-col gap-3">
                <Label
                  htmlFor="username"
                  className="block text-sm"
                >
                  Tên đăng nhập
                </Label>
                <Input
                  type="text"
                  id="username"
                  placeholder="Tên đăng nhập"
                  autoComplete="username"
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? "signin-username-error" : undefined}
                  {...register("username")}
                />
                {errors.username && (
                  <p id="signin-username-error" role="alert" className="text-destructive text-sm">
                    {errors.username.message}
                  </p>
                )}
              </div>

              {/* password */}
              <div className="flex flex-col gap-3">
                <Label
                  htmlFor="password"
                  className="block text-sm"
                >
                  Mật khẩu
                </Label>
                <PasswordInput aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "signin-password-error" : undefined} id="password" autoComplete="current-password" {...register("password")} />
                {errors.password && (
                  <p id="signin-password-error" role="alert" className="text-destructive text-sm">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* nút đăng nhập */}
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                Đăng nhập
              </Button>

              <div className="text-center text-sm">
                Chưa có tài khoản?{" "}
                <Link
                  className="underline underline-offset-4"
                  to="/signup"
                >
                  Đăng ký
                </Link>
              </div>
            </div>
          </form>
          <div className="bg-muted relative hidden md:block">
            <img
              src="/placeholder.png"
              alt=""
              className="absolute top-1/2 -translate-y-1/2 object-cover"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}