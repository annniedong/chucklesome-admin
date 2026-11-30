import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SECTIONS } from "@/config/admin-nav";

// Every tool, with what it is for, grouped the same way as the sidebar. Common tasks
// are shown above it by WorkflowGuide.
export default function Launchpad() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="launchpad-title" className="space-y-3">
        <div>
          <h2 id="launchpad-title" className="text-lg font-semibold">Every tool, by section</h2>
          <p className="text-sm text-muted-foreground">The same groups as the sidebar, with what each tool is for.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {SECTIONS.map((section) => (
            <Card key={section.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <section.icon className="h-4 w-4 text-primary" aria-hidden />
                  {section.label}
                </CardTitle>
                <CardDescription>{section.summary}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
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
    </div>
  );
}
