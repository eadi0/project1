"use client";

import { ExternalLink, Landmark } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { portalsFor } from "@/lib/land-records/portals";

/** Deep links to the state's Bhulekh-style portals and ISRO Bhuvan for self-verification. */
export function OfficialRecordLinks({ stateCode }: { stateCode: string }) {
  const portals = portalsFor(stateCode);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="size-5" /> Check the official records
        </CardTitle>
        <CardDescription>Open the government source and compare it with this report.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2 text-sm">
          {portals.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-3 rounded-md border p-2.5 hover:bg-secondary">
                <span>
                  <span className="font-medium text-brand-800">{p.label}</span>
                  <span className="block text-xs text-muted-foreground">{p.what}</span>
                </span>
                <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-brand-700" />
              </a>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
