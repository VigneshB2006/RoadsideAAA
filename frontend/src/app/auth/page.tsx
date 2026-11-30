"use client";

import * as React from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { Car, CheckCircle2, FileCheck2, KeyRound, Lock, Phone, ShieldCheck, User, Wrench } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { useRouter } from "next/navigation";
import axios from "axios";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { UserRole } from "@/types";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your mobile number or email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const phoneSchema = z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid mobile number with country code (for example, +15551234567)");
const registerSchema = z.object({
  name: z.string().min(2, "Name is required"),
  phone: phoneSchema,
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Confirm your password"),
  role: z.enum(["customer", "mechanic"]),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

const dashboardForRole: Record<UserRole, string> = {
  customer: "/dashboard/customer",
  mechanic: "/dashboard/mechanic",
  admin: "/dashboard/admin",
};

export default function AuthPage() {
  const router = useRouter();
  const { login, register: registerUser } = useAuth();
  const [message, setMessage] = React.useState("JWT authentication ready");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isOtpLoading, setIsOtpLoading] = React.useState(false);
  const [otpSent, setOtpSent] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [verificationToken, setVerificationToken] = React.useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);
  const [role, setRole] = React.useState<"customer" | "mechanic">("customer");

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      phone: "",
      password: "",
      confirmPassword: "",
      role: "customer",
    },
  });

  React.useEffect(() => {
    if (cooldownSeconds === 0) return;
    const timer = window.setTimeout(() => setCooldownSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const redirectByRole = (userRole: UserRole) => {
    router.replace(dashboardForRole[userRole]);
  };

  async function handleLogin(values: LoginForm) {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const credential = values.identifier.includes("@")
        ? { email: values.identifier, password: values.password }
        : { phone: values.identifier, password: values.password };
      const user = await login(credential);
      setMessage(`Welcome back, ${user.name}`);
      redirectByRole(user.role);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const msg = (err.response?.data as { message?: string })?.message;
        if (status === 429) {
          setErrorMsg(msg || "Too many requests. Please wait before trying again.");
        } else if (status === 401 || msg?.toLowerCase().includes("invalid")) {
          setErrorMsg("Invalid mobile number/email or password.");
        } else {
          setErrorMsg(msg || "Something went wrong. Please try again.");
        }
      } else {
        setErrorMsg("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSendOtp() {
    setErrorMsg(null);
    const phone = registerForm.getValues("phone");
    const validation = phoneSchema.safeParse(phone);
    if (!validation.success) {
      registerForm.setError("phone", { type: "validate", message: validation.error.issues[0]?.message });
      return;
    }
    registerForm.clearErrors("phone");

    setIsOtpLoading(true);
    setVerificationToken(null);
    try {
      const { data } = await api.post("/auth/otp/request", { phone });
      setOtpSent(true);
      setOtpCode("");
      setCooldownSeconds(data.cooldownSeconds ?? 60);
      setMessage(data.message || "Verification code sent.");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg((err.response?.data as { message?: string })?.message || "SMS delivery failed. Please try again later.");
      } else {
        setErrorMsg("SMS delivery failed. Please try again later.");
      }
    } finally {
      setIsOtpLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setErrorMsg(null);
    if (!/^\d{6}$/.test(otpCode)) {
      setErrorMsg("Enter the six-digit code sent to your mobile number.");
      return;
    }

    setIsOtpLoading(true);
    try {
      const { data } = await api.post("/auth/otp/verify", {
        phone: registerForm.getValues("phone"),
        otp: otpCode,
      });
      setVerificationToken(data.verificationToken);
      setMessage("Mobile number verified. You can now create your account.");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg((err.response?.data as { message?: string })?.message || "Unable to verify this code. Please try again.");
      } else {
        setErrorMsg("Unable to verify this code. Please try again.");
      }
    } finally {
      setIsOtpLoading(false);
    }
  }

  async function handleRegister(values: RegisterForm) {
    setErrorMsg(null);
    if (!verificationToken) {
      setErrorMsg("Verify your mobile number before creating an account.");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await registerUser({
        name: values.name,
        password: values.password,
        role: values.role,
        verificationToken,
      });
      setMessage(`Account created successfully for ${user.name}`);
      redirectByRole(user.role);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const msg = (err.response?.data as { message?: string })?.message;
        if (status === 429) {
          setErrorMsg(msg || "Too many requests. Please wait before trying again.");
        } else if (status === 409 || msg?.includes("registered")) {
          setErrorMsg(msg || "Mobile number is already registered. Please log in.");
        } else {
          setErrorMsg(msg || "Registration failed. Please try again.");
        }
      } else {
        setErrorMsg("Registration failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleForgotPassword() {
    setErrorMsg(null);
    setMessage("Password reset link queued for the selected email");
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-center">
        <section>
          <Badge variant="blue">
            <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Secure Access
          </Badge>
          <h1 className="mt-5 text-4xl font-semibold tracking-normal text-foreground sm:text-5xl">
            Role-based authentication for the full roadside network
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            Customers, mechanics, and admins sign into protected workflows backed by JWT auth, refresh tokens,
            password hashing, validation, and role-aware API guards.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Customer", icon: Car },
              { label: "Mechanic", icon: Wrench },
              { label: "Admin", icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-lg border bg-card p-4">
                  <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-foreground">{item.label}</p>
                </div>
              );
            })}
          </div>
        </section>

        <Card className="shadow-2xl shadow-blue-950/10">
          <CardHeader>
            <Badge variant={errorMsg ? "red" : "green"} className="w-fit">
              {errorMsg ?? message}
            </Badge>
            <CardTitle className="text-2xl">Welcome back</CardTitle>
            <CardDescription>Sign in with your mobile number or existing email, or register with SMS verification.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs.Root defaultValue="login">
              <Tabs.List className="grid grid-cols-3 rounded-lg border bg-muted p-1">
                {["login", "register", "forgot"].map((tab) => (
                  <Tabs.Trigger
                    key={tab}
                    value={tab}
                    className="rounded-md px-3 py-2 text-sm font-semibold capitalize text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                  >
                    {tab}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>

              <Tabs.Content value="login" className="mt-6">
                <form className="grid gap-4" onSubmit={loginForm.handleSubmit(handleLogin)}>
                  <label className="grid gap-2 text-sm font-medium">
                    Mobile number or email
                    <span className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <Input className="pl-10" autoComplete="username" {...loginForm.register("identifier")} />
                    </span>
                    {loginForm.formState.errors.identifier ? <span className="text-xs text-danger">{loginForm.formState.errors.identifier.message}</span> : null}
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    Password
                    <span className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <Input className="pl-10" type="password" {...loginForm.register("password")} />
                    </span>
                    {loginForm.formState.errors.password ? (
                      <span className="text-xs text-danger">{loginForm.formState.errors.password.message}</span>
                    ) : null}
                  </label>
                  <Button type="submit" size="lg" disabled={isSubmitting}>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    {isSubmitting ? "Authenticating..." : "Login"}
                  </Button>
                </form>
              </Tabs.Content>

              <Tabs.Content value="register" className="mt-6">
                <form className="grid gap-4" onSubmit={registerForm.handleSubmit(handleRegister)}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm font-medium">
                      Full name
                      <span className="relative">
                        <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        <Input className="pl-10" {...registerForm.register("name")} />
                      </span>
                      {registerForm.formState.errors.name ? (
                        <span className="text-xs text-danger">{registerForm.formState.errors.name.message}</span>
                      ) : null}
                    </label>
                    <label className="grid gap-2 text-sm font-medium">
                      Mobile number with country code
                      <Input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="+15551234567"
                        disabled={isOtpLoading || isSubmitting}
                        {...registerForm.register("phone", {
                          onChange: () => {
                            setErrorMsg(null);
                            setOtpSent(false);
                            setOtpCode("");
                            setVerificationToken(null);
                            setCooldownSeconds(0);
                          },
                        })}
                      />
                      {registerForm.formState.errors.phone ? (
                        <span className="text-xs text-danger">{registerForm.formState.errors.phone.message}</span>
                      ) : null}
                    </label>
                  </div>
                  <label className="grid gap-2 text-sm font-medium">
                    Password
                    <Input type="password" autoComplete="new-password" {...registerForm.register("password")} />
                    {registerForm.formState.errors.password ? (
                      <span className="text-xs text-danger">{registerForm.formState.errors.password.message}</span>
                    ) : null}
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    Confirm password
                    <Input type="password" autoComplete="new-password" {...registerForm.register("confirmPassword")} />
                    {registerForm.formState.errors.confirmPassword ? (
                      <span className="text-xs text-danger">{registerForm.formState.errors.confirmPassword.message}</span>
                    ) : null}
                  </label>
                  <div className="grid gap-3 sm:flex sm:items-center">
                    <Button type="button" variant="secondary" size="lg" onClick={handleSendOtp} disabled={isOtpLoading || cooldownSeconds > 0}>
                      {isOtpLoading ? "Sending..." : otpSent ? "Resend OTP" : "Send OTP"}
                    </Button>
                    {cooldownSeconds > 0 ? (
                      <span className="text-sm text-muted-foreground">Resend available in {cooldownSeconds}s</span>
                    ) : null}
                  </div>
                  {otpSent ? (
                    <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-end">
                      <label className="grid gap-2 text-sm font-medium">
                        Six-digit verification code
                        <Input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="000000"
                          value={otpCode}
                          onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                        />
                      </label>
                      <Button type="button" variant="outline" onClick={handleVerifyOtp} disabled={isOtpLoading || otpCode.length !== 6}>
                        {isOtpLoading ? "Verifying..." : "Verify OTP"}
                      </Button>
                    </div>
                  ) : null}
                  {verificationToken ? (
                    <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Mobile number verified
                    </p>
                  ) : null}
                  <div className="grid gap-2">
                    <span className="text-sm font-medium">Role</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(["customer", "mechanic"] as const).map((item) => (
                        <button
                          key={item}
                          type="button"
                          className={`rounded-lg border px-4 py-3 text-sm font-semibold capitalize transition ${
                            role === item ? "border-primary bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-200" : "bg-background"
                          }`}
                          onClick={() => {
                            setRole(item);
                            registerForm.setValue("role", item);
                          }}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  {role === "mechanic" ? (
                    <label className="grid gap-2 text-sm font-medium">
                      Verification documents
                      <span className="relative">
                        <FileCheck2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        <Input className="pl-10 file:border-0 file:bg-transparent file:text-sm" type="file" />
                      </span>
                    </label>
                  ) : null}
                  <Button type="submit" size="lg" disabled={isSubmitting || !verificationToken}>
                    {isSubmitting ? "Creating Account..." : "Create Account"}
                  </Button>
                </form>
              </Tabs.Content>

              <Tabs.Content value="forgot" className="mt-6">
                <div className="grid gap-4">
                  <label className="grid gap-2 text-sm font-medium">
                    Account email
                    <Input type="email" placeholder="you@example.com" />
                  </label>
                  <Button type="button" variant="secondary" size="lg" onClick={handleForgotPassword}>
                    Send Reset Link
                  </Button>
                </div>
              </Tabs.Content>
            </Tabs.Root>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
