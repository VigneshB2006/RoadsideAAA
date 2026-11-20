import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  Car,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Headphones,
  LocateFixed,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Wrench,
} from "lucide-react";
import { HeroScene } from "@/components/landing/hero-scene";
import { SectionHeading } from "@/components/landing/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emergencyServices, partners, processSteps, stats, testimonials } from "@/lib/data";
import { formatCurrency } from "@/lib/utils";

const featureCards = [
  {
    title: "Verified Mechanics",
    description: "KYC, document review, service categories, and quality signals for every partner.",
    icon: BadgeCheck,
    tone: "blue",
  },
  {
    title: "Live Arrival Tracking",
    description: "Customer and mechanic locations update through the repair lifecycle.",
    icon: LocateFixed,
    tone: "green",
  },
  {
    title: "Transparent Pricing",
    description: "Base fare, distance estimate, partner fee, and invoice history stay visible.",
    icon: CreditCard,
    tone: "amber",
  },
  {
    title: "Emergency Support",
    description: "SOS flows, hotline context, notifications, and support escalation built in.",
    icon: Headphones,
    tone: "red",
  },
];

const toneStyles = {
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-200",
  green: "bg-green-50 text-green-700 dark:bg-green-400/10 dark:text-green-200",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-200",
  red: "bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-200",
};

const faqs = [
  {
    question: "How fast can a mechanic arrive?",
    answer: "The demo predicts nearby partner arrival in 9 to 24 minutes depending on service category, traffic, and partner availability.",
  },
  {
    question: "Can mechanics accept or reject jobs?",
    answer: "Yes. The mechanic dashboard includes pending requests, availability, navigation, progress updates, earnings, ratings, and reviews.",
  },
  {
    question: "What can admins manage?",
    answer: "Admins can monitor users, mechanics, live requests, revenue analytics, reports, complaints, and verification queues.",
  },
  {
    question: "Is this ready for a real backend?",
    answer: "The project includes an Express REST API, JWT auth, role-based middleware, Mongoose models, validation, and seed data.",
  },
];

export default function Home() {
  return (
    <main className="bg-background">
      <section className="relative isolate overflow-hidden">
        <HeroScene />
        <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-3xl pt-6 text-white">
            <Badge className="border-white/20 bg-white/12 text-white backdrop-blur-md">
              <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Roadside AAA
            </Badge>
            <h1 className="mt-6 max-w-4xl text-4xl font-semibold leading-tight tracking-normal sm:text-6xl lg:text-7xl">
              Fast. Reliable. Roadside Assistance Anytime, Anywhere.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-white/78 sm:text-lg">
              Get connected with trusted mechanics and towing partners within minutes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="accent">
                <Link href="/booking">
                  Get Help Now <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" className="border-white/22 bg-white/10 text-white hover:bg-white/18" variant="outline">
                <Link href="/dashboard/mechanic">
                  Become a Partner <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="glass-panel rounded-lg p-4 text-white">
                <p className="text-2xl font-semibold tracking-normal">{stat.value}</p>
                <p className="mt-1 text-sm text-white/70">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b bg-card/55 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featureCards.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title}>
                <CardHeader>
                  <span className={`grid h-11 w-11 place-items-center rounded-lg ${toneStyles[feature.tone as keyof typeof toneStyles]}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <CardTitle className="mt-4">{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Emergency Services"
          title="Every breakdown flow in one premium marketplace"
          description="Customers get the right service, mechanics get qualified nearby jobs, and admins keep the whole operation accountable."
        />
        <div className="mx-auto mt-12 grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {emergencyServices.map((service) => (
            <Card key={service.name} className="group hover:-translate-y-1 hover:shadow-xl">
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <span className={`grid h-11 w-11 place-items-center rounded-lg ${toneStyles[service.accent]}`}>
                    {service.name.includes("Towing") ? (
                      <Truck className="h-5 w-5" aria-hidden="true" />
                    ) : service.name.includes("Fuel") ? (
                      <Car className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Wrench className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  <Badge variant={service.accent}>{service.eta}</Badge>
                </div>
                <CardTitle className="mt-4">{service.name}</CardTitle>
                <CardDescription>{service.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between border-t pt-4">
                  <span className="text-sm text-muted-foreground">Starts at</span>
                  <span className="font-semibold text-foreground">{formatCurrency(service.basePrice)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y bg-card/55 px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="How It Works"
          title="A calm workflow for stressful roadside moments"
          description="The booking flow guides users from emergency request to invoice and review with live status updates throughout."
        />
        <div className="mx-auto mt-12 grid max-w-7xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {processSteps.map((step, index) => (
            <div key={step} className="rounded-lg border bg-background p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-sm font-semibold text-white">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {index < processSteps.length - 1 ? <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : null}
              </div>
              <p className="mt-4 text-sm font-semibold text-foreground">{step}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <Badge variant="green">
              <BellRing className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Real-time Operations
            </Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-normal text-foreground sm:text-4xl">
              Live request orchestration for customers, mechanics, and admins
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Roadside AAA includes protected dashboards, booking status, mechanic availability, verification queues,
              analytics, complaints, notifications, and support workflows.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                { label: "Customer App", icon: Car, href: "/dashboard/customer" },
                { label: "Mechanic App", icon: Wrench, href: "/dashboard/mechanic" },
                { label: "Admin Console", icon: ShieldCheck, href: "/dashboard/admin" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Button key={item.label} asChild variant="outline">
                    <Link href={item.href}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border bg-card p-4 shadow-2xl shadow-blue-950/10">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border bg-background p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-200">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Customer request</p>
                    <p className="text-xs text-muted-foreground">Battery issue, Indiranagar</p>
                  </div>
                </div>
                <div className="mt-6 h-28 rounded-lg map-grid" />
              </div>
              <div className="rounded-lg border bg-background p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-green-50 text-green-700 dark:bg-green-400/10 dark:text-green-200">
                    <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Mechanic update</p>
                    <p className="text-xs text-muted-foreground">Accepted, ETA 9 min</p>
                  </div>
                </div>
                <div className="mt-6 space-y-3">
                  {["Navigation active", "Customer notified", "Estimate confirmed"].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      {item}
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border bg-background p-5 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Admin analytics</p>
                    <p className="text-xs text-muted-foreground">Revenue, completion rate, response time</p>
                  </div>
                  <Badge variant="amber">Live</Badge>
                </div>
                <div className="mt-6 grid h-32 grid-cols-7 items-end gap-2">
                  {[44, 58, 36, 76, 88, 62, 94].map((height, index) => (
                    <div key={index} className="rounded-t-lg bg-primary/85" style={{ height: `${height}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-card/55 px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Social Proof"
          title="Built for trust in the highest-stress customer moments"
          description="Transparent ETAs, partner identity, invoices, and reviews create confidence for every role."
        />
        <div className="mx-auto mt-12 grid max-w-7xl gap-4 md:grid-cols-3">
          {testimonials.map((testimonial) => (
            <Card key={testimonial.name}>
              <CardHeader>
                <div className="flex gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" aria-hidden="true" />
                  ))}
                </div>
                <CardDescription className="text-base text-foreground">{testimonial.quote}</CardDescription>
                <div className="pt-3">
                  <CardTitle>{testimonial.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{testimonial.role}</p>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
        <div className="mx-auto mt-12 flex max-w-7xl flex-wrap justify-center gap-3">
          {partners.map((partner) => (
            <span key={partner} className="rounded-lg border bg-background px-4 py-3 text-sm font-semibold text-muted-foreground">
              {partner}
            </span>
          ))}
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="FAQ"
          title="Operational depth without a heavy interface"
          description="The platform is structured for real production flows while keeping each screen quick to scan."
        />
        <div className="mx-auto mt-12 grid max-w-4xl gap-3">
          {faqs.map((faq) => (
            <Card key={faq.question}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquareText className="h-5 w-5 text-primary" aria-hidden="true" />
                  {faq.question}
                </CardTitle>
                <CardDescription>{faq.answer}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <footer className="border-t bg-secondary px-4 py-12 text-secondary-foreground sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              Roadside AAA
            </div>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
              Emergency assistance, verified mechanics, towing, tracking, vehicle history, reviews, and admin operations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="accent">
              <Link href="/booking">Request Assistance</Link>
            </Button>
            <Button asChild variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/15">
              <Link href="/auth">Partner Login</Link>
            </Button>
          </div>
        </div>
      </footer>
    </main>
  );
}
