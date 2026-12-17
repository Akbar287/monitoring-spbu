let confirmationOpen = false;
const approved = new WeakSet();

export async function confirmAction(message, destructive = false) {
    if (!message) return true;
    if (confirmationOpen) return false;

    const options = typeof message === 'string' ? { text: message } : message;
    confirmationOpen = true;
    try {
        const { default: Swal } = await import('sweetalert2');
        const result = await Swal.fire({
            icon: destructive ? 'warning' : 'question',
            titleText: options.title || (destructive ? 'Hapus data?' : 'Konfirmasi tindakan'),
            text: options.text,
            showCancelButton: true,
            confirmButtonText: options.confirmButtonText || (destructive ? 'Hapus' : 'Lanjutkan'),
            confirmButtonColor: destructive ? '#b42318' : '#3730a3',
            cancelButtonText: 'Batal',
            cancelButtonColor: '#526077',
            focusCancel: true,
            customClass: { popup: 'spbu-confirmation' },
        });
        return result.isConfirmed;
    } finally {
        confirmationOpen = false;
    }
}

export async function confirmSubmission(event, message, destructive = false) {
    const form = event.currentTarget instanceof HTMLFormElement ? event.currentTarget : event.target;
    if (!message || approved.has(form) || event.defaultPrevented) return;

    const submitter = (event.nativeEvent || event).submitter;
    event.preventDefault();
    event.stopImmediatePropagation?.();
    if (!await confirmAction(message, destructive) || !form.isConnected) return;

    approved.add(form);
    try {
        form.requestSubmit(submitter || undefined);
    } finally {
        approved.delete(form);
    }
}

export async function confirmNavigation(event, link, message, destructive = false) {
    if (!message || approved.has(link) || event.defaultPrevented) return;

    event.preventDefault();
    event.stopImmediatePropagation?.();
    if (!await confirmAction(message, destructive) || !link.isConnected) return;

    approved.add(link);
    try {
        link.click();
    } finally {
        approved.delete(link);
    }
}
