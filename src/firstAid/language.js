// Works out which language a question is in: 'hi' Hindi, 'hinglish' Hindi in English letters, or 'en'.
const HINGLISH = new Set(('hai hain nahi nhi gaya gayi gaye gya raha rahi rahe rha rhi mera meri mere mujhe muje liya kya kaise karu kare karein karna ' +
  'ne ko ka ki ke se mein aur ho hua hui tha thi aa lag laga lagi gir jal kaat kat dard khoon haath hath pair sar naak kaan aankh ' +
  'daant gale gala saans bukhar ulti dast khansi chot sujan jalan khujli chakkar bahut bohot kuch baar subah raat bacha bache ' +
  'bachche garam thanda pani paani dawai ilaj batao gira ghutna ungli dikkat').split(' '));

export function languageOf(text = '') {
  if (/\p{Script=Devanagari}/u.test(text)) return 'hi';
  const found = new Set((text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => HINGLISH.has(word)));
  return found.size >= 2 ? 'hinglish' : 'en';
}
