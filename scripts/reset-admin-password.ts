// Sets a new password for the admin login. The password is typed by the owner
// in the terminal, never shown, never stored anywhere but as a hash.
//
//   npx tsx scripts/reset-admin-password.ts
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

const MIN_LENGTH = 10;

function askHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!muted) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  if (!process.stdin.isTTY) throw new Error("Пусни командата в терминала, за да въведеш паролата.");

  const admins = await prisma.adminUser.findMany({ select: { id: true, email: true } });
  if (admins.length !== 1) throw new Error(`Очаквах точно един администратор, а са ${admins.length}.`);
  const [admin] = admins;

  console.log(`Администратор: ${admin.email}`);
  console.log(`Докато пишеш, на екрана няма да се вижда нищо. Паролата трябва да е поне ${MIN_LENGTH} знака.\n`);

  const first = await askHidden("Нова парола: ");
  if (first.length < MIN_LENGTH) throw new Error(`Паролата е по-къса от ${MIN_LENGTH} знака. Нищо не е променено.`);
  const second = await askHidden("Повтори я: ");
  if (first !== second) throw new Error("Двете не съвпадат. Нищо не е променено.");

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(first, 10) },
  });
  console.log("\nГотово. Влез в админа с новата парола.");
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
