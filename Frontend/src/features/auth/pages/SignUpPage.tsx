import { SignUpForm } from "@/features/auth/components/SignUpForm"

export const SignUpPage = () => {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-3 sm:p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignUpForm />
      </div>
    </div>
  );
};