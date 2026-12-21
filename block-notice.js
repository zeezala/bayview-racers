// The destination is fixed by the extension, never supplied by a page or API.
globalThis.BVRBlockNotice = function (node) {
  const link=document.createElement('a');
  link.href='https://discord.gg/BwVTHYvQdF';
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='Appeal on Discord';
  link.style.cssText='color:#63e7ff;text-decoration:underline;font-weight:700';
  const message=document.createElement('span');
  message.style.color='#ffb3ab';
  message.textContent='Pairing blocked due to suspected cheating. Contact the team with your BVR ID. ';
  node.replaceChildren(message,link);
};
