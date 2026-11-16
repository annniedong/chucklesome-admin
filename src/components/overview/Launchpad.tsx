import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SECTIONS } from "@/config/admin-nav";

// Every tool and workflow in the console, grouped the same way as the sidebar.
export default function Launchpad() {
  return (
    <section aria-labelledby="launchpad-title" className="space-y-4">
      <div>
        <h2 id="launchpad-title" className="text-lg font-semibold">Everything in the console</h2>
        <p className="text-sm text-muted-foreground">Each tool, with what it is for. Start a workflow to see the usual order.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {SECTIONS.map((section) => (
          <Card key={section.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <section.icon className="h-4 w-4 text-primary" />
                {section.label}
              </CardTitle>
              <CardDescription>{section.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {section.workflows?.map((workflow) => (
                <div key={workflow.label} className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm font-medium">{workflow.label}</p>
                  <p className="text-xs text-muted-foreground">{workflow.description}</p>
                  <ol className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                    {workflow.steps.map((step, i) => (
                      <li key={step.href} className="flex items-center gap-1">
                        {i > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                        <Link href={step.href} className="rounded-md border bg-background px-2 py-1 hover:bg-accent">
                          {i + 1}. {step.label}
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                {section.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="block rounded-md p-1.5 hover:bg-accent">
                      <span className="text-sm font-medium">{item.label}</span>
                      <span className="block text-xs text-muted-foreground">{item.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
