import { confirmNavigation, confirmSubmission } from './confirmation';

function message(element) {
    return element?.dataset.confirmMessage?.replace(/\\n/g, '\n');
}

document.addEventListener('submit', (event) => {
    const submitter = event.submitter;
    const trigger = message(submitter) ? submitter : event.target;
    confirmSubmission(event, message(trigger), trigger.dataset.confirmDanger === 'true');
}, true);

document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[data-confirm-message]');
    if (link) confirmNavigation(event, link, message(link), link.dataset.confirmDanger === 'true');
}, true);
