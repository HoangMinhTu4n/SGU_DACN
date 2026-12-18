import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { Button } from "@/shared/ui/button";
import { useUserStore } from "@/features/profile/store/useUserStore";
import type { UpdateUserProfilePayload, User } from "@/shared/types/user";

type EditableField = {
  key: keyof Pick<User, "displayName" | "username" | "email" | "phone">;
  label: string;
  type?: string;
};

const PERSONAL_FIELDS: EditableField[] = [
  { key: "displayName", label: "Tên hiển thị" },
  { key: "username", label: "Tên người dùng" },
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Số điện thoại" },
];

type Props = {
  userInfo: User | null;
};

const PersonalInfoForm = ({ userInfo }: Props) => {
  const { updateUserProfile } = useUserStore();
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<UpdateUserProfilePayload>({
    displayName: userInfo?.displayName ?? "",
    username: userInfo?.username ?? "",
    email: userInfo?.email ?? "",
    phone: userInfo?.phone ?? "",
    bio: userInfo?.bio ?? "",
  });

  const handleInputChange = (
    key: keyof Pick<UpdateUserProfilePayload, "displayName" | "username" | "email" | "phone" | "bio">
  ) =>
    (
      e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setFormData((prev) => ({
        ...prev,
        [key]: e.target.value,
      }));
    };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateUserProfile(formData);
    } finally {
      setSaving(false);
    }
  };

  if (!userInfo) return null;

  return (
    <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {PERSONAL_FIELDS.map(({ key, label, type }) => (
              <div
                key={key}
                className="space-y-2"
              >
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  type={type ?? "text"}
                  value={formData[key] ?? ""}
                  onChange={handleInputChange(key)}
                  className="h-10 rounded-lg"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Giới thiệu</Label>
            <Textarea
              id="bio"
              rows={3}
              value={formData.bio ?? ""}
              onChange={handleInputChange("bio")}
              className="resize-none rounded-lg"
            />
          </div>

          <div className="sticky bottom-0 flex justify-end border-t border-border bg-popover py-3">
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
    </form>
  );
};

export { PersonalInfoForm };