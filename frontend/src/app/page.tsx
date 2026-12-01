import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HeroScene } from "@/components/landing/hero-scene";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="relative min-h-[calc(100svh-4rem)] overflow-hidden bg-background lg:h-[calc(100svh-4rem)] lg:min-h-0">
      <HeroScene />
      <section className="relative mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-2 px-4 py-6 sm:px-6 lg:h-full lg:min-h-0 lg:grid-cols-[1.04fr_0.96fr] lg:gap-0 lg:px-8 lg:py-4">
        <div className="relative z-10 max-w-2xl pb-1 pt-5 text-center sm:pt-8 lg:py-10 lg:text-left">
          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-[#153b70] sm:text-5xl lg:text-6xl xl:text-7xl">
            Roadside Assistance, Whenever You Need It.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg lg:mx-0 lg:mt-5">
            Get connected with a nearby mechanic for breakdowns, battery trouble, and more.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
            <Button asChild size="lg" className="w-full shadow-lg shadow-blue-900/15 sm:w-auto">
              <Link href="/booking">
                Get Assistance <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <div className="flex items-center gap-4 text-sm font-semibold">
              <Link className="rounded-md px-2 py-2 text-blue-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" href="/auth?tab=login">
                Login
              </Link>
              <span aria-hidden="true" className="h-4 w-px bg-blue-200" />
              <Link className="rounded-md px-2 py-2 text-blue-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" href="/auth?tab=register">
                Register
              </Link>
            </div>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[34rem] items-center justify-center lg:max-w-none">
          <Image
            src="/images/mechanic-illustration.svg"
            alt="Roadside mechanic in a blue uniform holding a large wrench"
            width={640}
            height={640}
            priority
            className="h-[min(74vw,23rem)] w-full max-w-[30rem] object-contain sm:h-[min(72vw,30rem)] lg:h-[min(70vh,37rem)] lg:max-w-[38rem]"
          />
        </div>
      </section>
    </main>
  );
}
