/* The team, in one place. Edit the heading, names, roles, descriptions or photos HERE and nowhere else:
   the About page, the homepage preview, Nora's spoken and typed answers and the two serverless functions all read this file.
   Photos live in /team as 800 x 960 WebP files (5:6), in full colour. */
(function (root) {
  const TEAM = {
    heading: ['The minds', 'behind NeuroScan.'],
    line: 'Four minds. One purpose. Exploring the intersection of artificial intelligence, medical imaging and human-centered technology.',
    members: [
      { no: '01', name: 'Arshan Alam', role: 'AI Integration & Product Development', about: 'Focused on AI integration, product architecture and intelligent user experiences.', photo: 'team/arshan-alam.webp',
        topics: 'ai integration artificial intelligence product architecture nora assistant voice experience' },
      { no: '02', name: 'Devansh Mishra', role: 'Machine Learning & Backend Engineering', about: 'Focused on model development, data processing, backend architecture and performance optimization.', photo: 'team/devansh-mishra.webp',
        topics: 'machine learning ml model training data dataset backend server performance optimization optimisation' },
      { no: '03', name: 'Akshay Varshney', role: 'Software Engineering & UI/UX Design', about: 'Focused on application development, interface design and seamless user experiences.', photo: 'team/akshay-varshney.webp',
        topics: 'software application development interface design ui ux frontend website' },
      { no: '04', name: 'Abhayanshu Kumar', role: 'Research & Quality Assurance', about: 'Focused on research methodology, system testing, model evaluation and documentation.', photo: 'team/abhayanshu-kumar.webp',
        topics: 'research methodology quality assurance qa testing evaluation documentation validation' }
    ]
  };
  const and = s => s.replace(/&/g, 'and');
  /* one sentence per person. Only what is written above; nothing is added. */
  TEAM.summary = lang => (lang === 'hi' ? 'NeuroScan को चार लोगों की टीम ने बनाया है। ' : lang === 'hg' ? 'NeuroScan ko chaar logon ki team ne banaya hai. ' : 'NeuroScan was built by a team of four. ')
    + TEAM.members.map(m => m.name + ': ' + and(m.role) + '.').join(' ');
  /* "who worked on machine learning?": the member whose role, description or topic words match best, or null */
  TEAM.find = topic => {
    const words = String(topic || '').toLowerCase().split(/[^a-z/]+/).filter(w => w.length > 1 && !['the', 'on', 'of', 'and', 'for', 'part', 'side', 'work', 'worked', 'did', 'who', 'neuroscan'].includes(w)); if (!words.length) return null;
    let best = null, top = 0;
    TEAM.members.forEach(m => { const hay = ' ' + (m.role + ' ' + m.about + ' ' + m.topics).toLowerCase().replace(/[^a-z/]+/g, ' ') + ' '; const n = words.filter(w => hay.includes(' ' + w + ' ')).length; if (n > top) { top = n; best = m; } });
    return best;
  };
  TEAM.answer = (lang, topic) => { const m = TEAM.find(topic); if (!m) return TEAM.summary(lang);
    return (lang === 'hi' ? `${m.name}: ${and(m.role)}। ` : `${m.name}: ${and(m.role)}. `) + m.about; };
  /* for the assistants' instructions: names, roles and descriptions */
  TEAM.facts = () => TEAM.members.map(m => `${m.name}, ${and(m.role)}. ${m.about}`).join(' ');
  (root.NS = root.NS || {}).TEAM = TEAM;
  if (typeof module !== 'undefined') module.exports = TEAM;
})(typeof self !== 'undefined' ? self : globalThis);
