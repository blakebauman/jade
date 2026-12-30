export function downloadWav(bytes: ArrayBuffer, filename: string) {
	const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	link.remove();
	// Give Safari time to start the download before releasing the blob.
	window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
