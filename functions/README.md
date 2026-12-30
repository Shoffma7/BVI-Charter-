Deploy from the repo root on any computer with Node 22 or newer:
  npm i -g firebase-tools && firebase login
  cd functions && npm install && npm test && cd ..
  firebase deploy --only functions,firestore:rules

Test the logic offline any time: cd functions && node test.js

Emergency stop (no redeploy): in the Firebase console, Firestore, create collection hubSystem,
document "push", field enabled = false (boolean). Set it back to true, or delete the document, to resume.

What sends, and when:
  new poll          everyone except the author
  expense request   the fund holder only (exact name; a bare first name only if it matches one person)
  plan change       only when a route that was ALREADY set changes; first-time fills send nothing
  evening reminder  7 pm boat time (Atlantic), the evening before each charter day, Feb 11-18, 2027,
                    only for days that have a From and To filled in
  organizer message  Plan tab > Message the crew (organizers only). Everyone registered, once, 30 second gap; also shown on Home for 3 days
