"use client";

import * as React from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { Car, FileCheck2, KeyRound, Lock, Phone, ShieldCheck, User, Wrench } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrandMark } from "@/components/brand/brand-mark";

import { useRouter } from "next/navigation";
import axios from "axios";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/types";

const loginSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid mobile number with country code"),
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
type AuthTab = "login" | "register" | "forgot";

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
  const [role, setRole] = React.useState<"customer" | "mechanic">("customer");
  const [activeTab, setActiveTab] = React.useState<AuthTab>("login");

  React.useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab === "login" || requestedTab === "register" || requestedTab === "forgot") {
      setActiveTab(requestedTab);
    }
  }, []);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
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

  const redirectByRole = (userRole: UserRole) => {
    router.replace(dashboardForRole[userRole]);
  };

  async function handleLogin(values: LoginForm) {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const user = await login(values);
      setMessage(`Welcome back, ${user.name}`);
      redirectByRole(user.role);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const msg = (err.response?.data as { message?: string })?.message;
        if (status === 429) {
          setErrorMsg(msg || "Too many requests. Please wait before trying again.");
        } else if (status === 401 || msg?.toLowerCase().includes("invalid")) {
          setErrorMsg("Invalid mobile number or password.");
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

  async function handleRegister(values: RegisterForm) {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const user = await registerUser({
        name: values.name,
        phone: values.phone,
        password: values.password,
        role: values.role,
      });
      setMessage(`Account created successfully for ${user.name}`);
      redirectByRole(user.role);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const responseData = err.response?.data as { message?: string; code?: string } | undefined;
        const msg = responseData?.message;
        if (status === 429) {
          setErrorMsg(msg || "Too many requests. Please wait before trying again.");
        } else if (responseData?.code === "PHONE_ALREADY_REGISTERED") {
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
          <Link href="/" className="mb-6 inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <BrandMark className="h-12 w-12" />
            <span className="text-lg font-bold tracking-tight text-[#153b70]">Roadside AAA</span>
          </Link>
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
            <CardDescription>Sign in or create an account using your mobile number and password.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs.Root
              value={activeTab}
              onValueChange={(value) => {
                if (value === "login" || value === "register" || value === "forgot") {
                  setActiveTab(value);
                }
              }}
            >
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
                    Mobile number with country code
                    <span className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <Input className="pl-10" type="tel" inputMode="tel" autoComplete="tel" placeholder="+15551234567" {...loginForm.register("phone")} />
                    </span>
                    {loginForm.formState.errors.phone ? <span className="text-xs text-danger">{loginForm.formState.errors.phone.message}</span> : null}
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
                        disabled={isSubmitting}
                        {...registerForm.register("phone", {
                          onChange: () => {
                            setErrorMsg(null);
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
                  <Button type="submit" size="lg" disabled={isSubmitting}>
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
