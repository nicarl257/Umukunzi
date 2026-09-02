// ============================================================
// EDIT ME — day 1's memory timeline. One entry per milestone, shown
// left to right along the winding path as she scrolls.
// photo: a path under public/media/.
// note: the caption written on the sticky note.
// location: short tag line under the caption (where/what the photo
//   was — optional, omit the field to leave it off a note).
// focus: CSS object-position for the circular crop (e.g. '50% 20%') —
//   optional, only needed when the default center crop cuts off the
//   face on a full-body/off-center photo.
//
// The very last entry can instead be a "finale" stop: the path comes
// in level (not high/low like the others), reaches `photo`, then
// forks into the two `branches` photos (same size, one above/one
// below) with one shared `note` beside them. See MemoryTimeline.jsx.
// ============================================================

export const MEMORIES = [
  {
    photo: '/media/timeline-01.jpeg',
    note: "History behind the scenes in the library! I'll finally admit the truth: I pretended your laptop needed 'urgent repairs' just to have an excuse to hang out with you. Barely any tech work happened, but it was totally worth it. Now I have this picture to look at whenever I miss you 😢❤️",
    location: 'Picture Taken in Library',
  },
  {
    photo: '/media/timeline-02.jpeg',
    note: "The bittersweet day we shared right before parting ways, knowing it was the last time we'd see each other for a while. That was the moment I saw a smile that never truly went away. Ever since then, you've kept smiling at me, giving me a feeling that words just can't define—only the heart can truly feel it ❤️",
    location: 'Picture taken at Jeremic, which was our favorite relaxing spot whenever we had zero energy left for walking.',
  },
  {
    photo: '/media/timeline-03.jpeg',
    note: "On a Sabbath, right where the sparks were directing us. On Friday, we agreed for the very first time that we wanted a truly beautiful picture together, and I kept wondering how it was going to turn out. I thank Samsung for making it happen and for how stunning it still looks today. I won't forget how we had sample poses lined up and never even used them, because we didn't try to copy anyone, we just naturally became ourselves and created our own pose.",
  },
  {
    photo: '/media/timeline-04.jpeg',
    note: 'First time to check on s24 ultra\nMy language "other kids"\nMy iPhone became a small thing before yours\n\nAnyway i left community center dreaming in how this gonna be in my mind cuz i just started dreaming about us and seeing posing in that way felt that i am became the best photographer😅',
  },
  {
    photo: '/media/timeline-05.jpeg',
    note: "This picture reminds me of the best gift ever\n\nYou came from home with it and you wanted to surprise me with the new hairstyle. Yes at night we were laughing that they didn't do it well but the next day you were looking amazing and till today i am still waiting for this hairstyle again\n\nThe best part of the story is that the package came open and still caught me off guard because your hairstyle was so beautiful",
    focus: '50% 20%',
  },
  {
    photo: '/media/timeline-06.jpeg',
    note: "I call this picture a goodbye without a kiss\n\nA goodbye that never felt like it. We meet smiling as usual when we are going for walks and we never knew that the walk will bring us to say goodbye\n\nHowever, we took the picture feeling like others telling us we don't have a goodbye picture then boom we took one and it's still among our favorite picture",
    focus: '50% 32%',
  },
  {
    photo: '/media/timeline-07.jpeg',
    note: 'Here is the creation of "i have something for you"\n\nA boy from the village we never thought of receiving random photos packages for him to decide which one should it be posted\n\nI am still loving that till today and also I am trying to be like you so that you become the only one who has concern about my photos',
    focus: '50% 28%',
  },
  {
    photo: '/media/timeline-08.jpeg',
    focus: '50% 22%',
    branches: [
      { photo: '/media/timeline-09.jpeg', focus: '50% 24%' },
      { photo: '/media/timeline-10.jpeg', focus: '50% 26%' },
    ],
    note: 'I have found peace in you,\nand I carry zero regrets.\nMy only wish is to grow old by your side.\n\nAnd if I have to go before you,\nI\'ll keep your picture tucked in my pocket,\njust so I can show everyone in heaven\nwho it was that made me a better man.',
  },
]
