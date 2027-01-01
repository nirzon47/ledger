import { type FormEvent, useState } from "react";
import { AmountInput } from "@/components/amount-input";
import { FormActions, MonthStepper, Segmented } from "@/components/form-parts";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, type Goal, type GoalInput } from "@/lib/api";
import { toPaise } from "@/lib/calc";
import { confirmWithHaptic } from "@/lib/haptics";
import { toMonth } from "@/lib/month";
import { useSave } from "@/lib/use-save";

const states = [
	{ value: "upcoming", label: "Upcoming" },
	{ value: "done", label: "Done" },
] as const;

type Props = { initial?: Goal; onDone: () => void };

export function GoalForm({ initial, onDone }: Props) {
	const { run, saving, error } = useSave(onDone);
	const [name, setName] = useState(initial?.name ?? "");
	const [amount, setAmount] = useState(
		initial ? String(initial.amount / 100) : "",
	);
	const [month, setMonth] = useState(
		initial?.target_month ?? toMonth(new Date()),
	);
	const [state, setState] = useState<"upcoming" | "done">(
		initial?.done ? "done" : "upcoming",
	);

	function submit(event: FormEvent) {
		event.preventDefault();
		const paise = toPaise(amount);
		if (paise === null) return;
		const body: GoalInput = {
			name,
			amount: paise,
			target_month: month,
			done: state === "done",
		};
		run(() =>
			initial
				? api(`/goals/${initial.id}`, { method: "PUT", body })
				: api("/goals", { method: "POST", body }),
		);
	}

	function remove() {
		if (!initial || !confirmWithHaptic(`Delete ${initial.name}?`)) return;
		run(() => api(`/goals/${initial.id}`, { method: "DELETE" }));
	}

	return (
		<form onSubmit={submit}>
			<FieldGroup className="gap-4">
				{initial && (
					<Segmented value={state} options={states} onChange={setState} />
				)}
				{state === "done" && !initial?.done && (
					<FieldDescription>
						Your corpus won't change. Record the payment with Add / withdraw.
					</FieldDescription>
				)}
				<Field>
					<FieldLabel htmlFor="goal-name">Name</FieldLabel>
					<Input
						id="goal-name"
						required
						maxLength={100}
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor="goal-amount">Amount (₹)</FieldLabel>
					<AmountInput
						id="goal-amount"
						value={amount}
						onChange={setAmount}
						required
					/>
				</Field>
				<Field>
					<FieldTitle>Target month</FieldTitle>
					<MonthStepper value={month} onChange={setMonth} />
				</Field>
				{error && <FieldError>{error}</FieldError>}
				<FormActions saving={saving} onDelete={initial && remove} />
			</FieldGroup>
		</form>
	);
}
