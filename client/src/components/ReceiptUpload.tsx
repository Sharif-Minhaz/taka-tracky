import { useRef, useState } from "react";
import { useUploadReceipt } from "../hooks/useExpenses";

type ReceiptUploadProps = {
	currentKey: string | null;
	onUploaded: (key: string) => void;
	onCleared: () => void;
};

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function ReceiptUpload({ currentKey, onUploaded, onCleared }: ReceiptUploadProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const upload = useUploadReceipt();
	const [error, setError] = useState<string | null>(null);

	async function handleFile(file: File) {
		setError(null);
		if (!ALLOWED.includes(file.type)) {
			setError("Only JPG, PNG, or WebP images are allowed.");
			return;
		}
		if (file.size > MAX_SIZE) {
			setError("File must be 5MB or smaller.");
			return;
		}
		try {
			const key = await upload.mutateAsync({ file });
			onUploaded(key);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Upload failed");
		}
	}

	return (
		<div className="space-y-2">
			<label className="block text-sm font-medium text-slate-700">Receipt</label>

			{currentKey ? (
				<div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
					<span className="truncate text-slate-700">Attached: {currentKey.split("/").pop()}</span>
					<button
						type="button"
						onClick={onCleared}
						className="text-red-600 hover:underline"
					>
						Remove
					</button>
				</div>
			) : (
				<div className="flex items-center gap-3">
					<button
						type="button"
						onClick={() => inputRef.current?.click()}
						disabled={upload.isPending}
						className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
					>
						{upload.isPending ? "Uploading…" : "Upload image"}
					</button>
					<span className="text-xs text-slate-400">JPG, PNG, or WebP up to 5MB</span>
				</div>
			)}

			<input
				ref={inputRef}
				type="file"
				accept={ALLOWED.join(",")}
				className="hidden"
				onChange={(event) => {
					const file = event.target.files?.[0];
					if (file) handleFile(file);
					event.target.value = "";
				}}
			/>

			{error ? (
				<p className="text-xs text-red-600" role="alert">
					{error}
				</p>
			) : null}
		</div>
	);
}
