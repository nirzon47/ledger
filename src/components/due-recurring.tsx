import { useSuspenseQueries } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { TransactionForm } from "@/components/transaction-form";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { Recurring, TransactionInput } from "@/lib/api";
import { formatDay, formatMoney } from "@/lib/format";
import { defaultMonth, recurringDate, toMonth } from "@/lib/month";
import { queries, useLists } from "@/lib/queries";

export function DueRecurring({ month }: { month: string }) {
	const { accounts } = useLists();
	const [preset, setPreset] = useState<TransactionInput | null>(null);
	const now = toMonth(new Date());
	const open = month === defaultMonth();
	const months = open ? [now, month] : [month];
	const due = useSuspenseQueries({ queries: months.map(queries.due) });

	const toPreset = (r: Recurring, month: string): TransactionInput => ({
		type: r.type,
		date: recurringDate(
			month,
			r.day,
			accounts.find((a) => a.id === r.account_id),
		),
		budget_month: month,
		amount: r.amount,
		description: r.description,
		category_id: r.category_id,
		account_id: r.account_id,
		recurring_id: r.id,
	});
	// the open month lists what gets charged by the end of this calendar month
	const items = months
		.flatMap((m, i) => due[i].data.map((r) => ({ r, p: toPreset(r, m) })))
		.filter(({ p }) => !open || p.date.slice(0, 7) <= now)
		.sort((a, b) => a.p.date.localeCompare(b.p.date));
	if (items.length === 0) return null;

	return (
		<>
			<Card>
				<CardHeader>
					<CardTitle>Recurring due</CardTitle>
					<CardDescription>
						Not added yet. Review each before saving.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<ul className="divide-y">
						{items.map(({ r, p }) => {
							return (
								<li
									key={`${p.budget_month}-${r.id}`}
									className="flex items-center justify-between gap-3 py-2 text-sm"
								>
									<span className="min-w-0">
										<span className="block truncate">{r.description}</span>
										<span className="block text-xs text-muted-foreground">
											{formatDay(p.date)}
											{r.account && ` · ${r.account}`}
										</span>
									</span>
									<span className="flex items-center gap-2">
										<span className="tabular-nums">
											{formatMoney(r.amount)}
										</span>
										<Button
											variant="outline"
											size="sm"
											onClick={() => setPreset(p)}
										>
											<PlusIcon />
											Add
										</Button>
									</span>
								</li>
							);
						})}
					</ul>
				</CardContent>
			</Card>
			<Dialog
				open={preset !== null}
				onOpenChange={(open) => !open && setPreset(null)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Add {preset?.description}</DialogTitle>
					</DialogHeader>
					{preset && (
						<TransactionForm
							key={preset.recurring_id}
							preset={preset}
							onSaved={() => setPreset(null)}
						/>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
