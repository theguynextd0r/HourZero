// Short, plain-language guidance. "reporter" is for the person who raised the ticket;
// "responder" is the first-hour checklist for the IT / security team.

export const PLAYBOOKS = {
  phishing: {
    label: 'Phishing / suspicious message',
    reporter: [
      'Do not click any more links or open attachments in that message.',
      'Do not reply to or forward the message to colleagues.',
      'If you entered a password or code, change that password now from a trusted device.',
    ],
    responder: [
      'Get the original message (with headers) from the reporter.',
      'Check whether anyone else received it and pull or block it across mailboxes.',
      'Block the sender domain and any links or attachments in it.',
      'If credentials were entered: reset the password, revoke sessions, review sign-in logs and MFA methods.',
    ],
  },
  account_takeover: {
    label: 'Possible account takeover',
    reporter: [
      'Change your password now from a device you trust.',
      'Do not approve any sign-in or MFA prompt you did not start.',
      'Tell the help desk about any messages or changes you did not make.',
    ],
    responder: [
      'Reset the password and revoke all active sessions and tokens.',
      'Review sign-in logs, MFA methods and recently added devices.',
      'Check mailbox forwarding and inbox rules; remove any unknown ones.',
      'Find out what the account could access (mail, files, systems) to judge data exposure.',
    ],
  },
  malware: {
    label: 'Possible malware',
    reporter: [
      'Disconnect the computer from Wi-Fi or the network cable, but do not switch it off.',
      'Do not plug in USB drives or open more files on it.',
      'Write down any messages or pop-ups you saw.',
    ],
    responder: [
      'Isolate the device using your endpoint tool.',
      'Collect antivirus / EDR alerts and the file or link involved.',
      'Check other devices for the same indicator.',
      'If files were encrypted: treat as ransomware, preserve evidence, check backups, escalate immediately.',
    ],
  },
  data_leak: {
    label: 'Possible data leak',
    reporter: [
      'Do not delete anything yet; it may be needed as evidence.',
      'If you sent something to the wrong person, tell the help desk who it went to and what was in it.',
      'Remove any public sharing link if you created one.',
    ],
    responder: [
      'Identify exactly what data went where, and how many people are affected.',
      'Ask the recipient to delete it and confirm in writing; recall or revoke links where possible.',
      'Decide whether personal data was involved and whether there is a risk to individuals.',
      'Record the facts and decisions on this ticket for the breach register.',
    ],
  },
  lost_device: {
    label: 'Lost or stolen device',
    reporter: [
      'Tell the help desk what device it was, when and where you last had it.',
      'If it was stolen, report it to the police and keep the reference number.',
      'Change passwords for accounts that were signed in on the device.',
    ],
    responder: [
      'Lock or wipe the device remotely through your device management tool.',
      'Check whether the disk was encrypted and whether the screen lock was on.',
      'Revoke sessions and tokens for accounts used on the device.',
      'List what data was stored on or reachable from the device.',
    ],
  },
};
