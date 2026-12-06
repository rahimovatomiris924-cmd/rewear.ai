import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LogOut, Mail } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { useReWear } from "@/lib/rewear-context";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Вход и регистрация — ReWear AI" },
      { name: "description", content: "Войдите или создайте аккаунт ReWear AI, чтобы сохранять гардероб и образы." },
      { property: "og:title", content: "Вход и регистрация — ReWear AI" },
      { property: "og:description", content: "Войдите или создайте аккаунт ReWear AI, чтобы сохранять гардероб и образы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function GoogleGLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { user, updateDisplayName, signOut } = useReWear();
  const navigate = useNavigate();

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regError, setRegError] = useState("");
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetBusy, setResetBusy] = useState(false);

  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    setProfileName(user?.name ?? "");
  }, [user?.name]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(loginEmail.trim())) {
      setLoginError("Введите корректный адрес электронной почты.");
      return;
    }
    if (loginPassword.length < 6) {
      setLoginError("Пароль должен содержать минимум 6 символов.");
      return;
    }
    setLoginError("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    setBusy(false);
    if (error) {
      setLoginError("Неверный email или пароль, либо почта ещё не подтверждена.");
      return;
    }
    toast.success("Вы вошли в аккаунт");
    navigate({ to: "/" });
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setRegError("Укажите ваше имя.");
      return;
    }
    if (!isValidEmail(regEmail.trim())) {
      setRegError("Введите корректный адрес электронной почты.");
      return;
    }
    if (regPassword.length < 6) {
      setRegError("Пароль должен содержать минимум 6 символов.");
      return;
    }
    setRegError("");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: regEmail.trim(),
      password: regPassword,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: regName.trim() },
      },
    });
    setBusy(false);
    if (error) {
      setRegError(error.message);
      return;
    }
    if (!data.session) {
      setConfirmSentTo(regEmail.trim());
      return;
    }
    toast.success("Аккаунт создан");
    navigate({ to: "/" });
  };

  const handleOAuth = async (provider: "google" | "lovable") => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    setBusy(false);
    if (result.error) {
      toast.error("Не удалось выполнить вход. Попробуйте ещё раз.");
      return;
    }
    if (result.redirected) return;
    toast.success("Вы вошли в аккаунт");
    navigate({ to: "/" });
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(resetEmail.trim())) {
      toast.error("Введите корректный email.");
      return;
    }
    setResetBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetBusy(false);
    if (error) {
      toast.error("Не удалось отправить письмо для сброса пароля.");
      return;
    }
    toast.success("Ссылка для сброса пароля отправлена на почту");
    setResetOpen(false);
    setResetEmail("");
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      await updateDisplayName(profileName);
      toast.success("Имя профиля обновлено");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось сохранить имя");
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      {user ? (
        <Card className="border bg-card">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">Синхронизация включена</span>
            </div>
            <CardTitle className="mt-1 text-2xl">{user.name}</CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveProfile} className="space-y-3 border-b pb-4">
              <div>
                <Label htmlFor="profile-name">Имя профиля</Label>
                <Input
                  id="profile-name"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              <Button type="submit" variant="secondary" disabled={profileSaving} className="w-full">
                {profileSaving ? "Сохраняю..." : "Сохранить имя"}
              </Button>
            </form>
            <Button asChild className="w-full">
              <Link to="/">Перейти к подбору образа</Link>
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                await signOut();
                toast.success("Вы вышли из аккаунта");
                navigate({ to: "/auth", replace: true });
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Выйти
            </Button>
          </CardContent>
        </Card>
      ) : confirmSentTo ? (
        <Card className="border bg-card shadow-xs">
          <CardHeader className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Mail className="h-6 w-6" />
            </div>
            <CardTitle className="mt-3 text-xl">Подтвердите почту</CardTitle>
            <CardDescription>
              Мы отправили письмо со ссылкой подтверждения на <strong>{confirmSentTo}</strong>. Перейдите по ссылке в письме, чтобы завершить регистрацию.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" onClick={() => setConfirmSentTo(null)}>
              Вернуться ко входу
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border bg-card shadow-xs">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Добро пожаловать в ReWear{"\u00A0"}AI</CardTitle>
            <CardDescription>
              Войдите или зарегистрируйтесь, чтобы сохранять гардероб, фото и оценки образов между устройствами
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => handleOAuth("google")}
                className="h-10 w-full gap-[10px] border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F8F9FA] hover:text-[#1F1F1F]"
              >
                <GoogleGLogo />
                Продолжить с Google
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => handleOAuth("lovable")}
                className="h-10 w-full gap-[10px] px-3 text-sm font-medium"
              >
                <LovableMark className="h-[18px] w-[18px]" />
                Продолжить с Lovable
              </Button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>или по электронной почте</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Вход</TabsTrigger>
                <TabsTrigger value="register">Регистрация</TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-5">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="login-email">Электронная почта</Label>
                    <Input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="student@almaty.kz"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Пароль</Label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(loginEmail);
                          setResetOpen(true);
                        }}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Забыли пароль?
                      </button>
                    </div>
                    <Input
                      id="login-password"
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Минимум 6 символов"
                      className="mt-1.5"
                    />
                  </div>
                  {loginError && <p className="text-sm text-destructive">{loginError}</p>}
                  <Button type="submit" disabled={busy} className="w-full">
                    {busy ? "Входим..." : "Войти"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register" className="mt-5">
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <Label htmlFor="reg-name">Имя</Label>
                    <Input
                      id="reg-name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Айгерим"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label htmlFor="reg-email">Электронная почта</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="student@almaty.kz"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label htmlFor="reg-password">Пароль</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Минимум 6 символов"
                      className="mt-1.5"
                    />
                  </div>
                  {regError && <p className="text-sm text-destructive">{regError}</p>}
                  <Button type="submit" disabled={busy} className="w-full">
                    {busy ? "Создаём..." : "Создать аккаунт"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Сброс пароля</DialogTitle>
            <DialogDescription>
              Укажите почту аккаунта — отправим ссылку для установки нового пароля.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <Label htmlFor="reset-email">Электронная почта</Label>
              <Input
                id="reset-email"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="student@almaty.kz"
                className="mt-1.5"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setResetOpen(false)}>Отмена</Button>
              <Button type="submit" disabled={resetBusy}>
                {resetBusy ? "Отправляю..." : "Отправить ссылку"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}