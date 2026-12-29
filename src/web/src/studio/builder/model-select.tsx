import Link from "next/link";
import { Cpu } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";

interface ModelSelectProps {
  models: ApiKey[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  disabled?: boolean;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

export function ModelSelect({ models, value, onChange, className, disabled, ...props }: ModelSelectProps) {
  if (!models.length) return <Button asChild variant="outline" className={className}><Link href="/studio/models"><Cpu /> Connect a model first</Link></Button>;
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={cn("min-w-0 max-w-full", className)} {...props}>
        <span className="flex min-w-0 items-center gap-2"><Cpu className="text-primary" /><span className="truncate"><SelectValue placeholder="Pick a model" /></span></span>
      </SelectTrigger>
      <SelectContent>
        {models.map((model) => <SelectItem key={model.id} value={model.id}>{model.name}, {model.model_name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
