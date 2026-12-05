// Seeds the specialization list. Safe to run more than once.
// Run: node prisma/seed.js
require('dotenv/config');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const SPECIALIZATIONS = [
  ['Anxiety', 'Worry, panic and anxiety-related concerns'],
  ['Depression', 'Low mood, loss of interest and related concerns'],
  ['Stress management', 'Work, study and life stress'],
  ['Trauma and PTSD', 'Recovery after traumatic experiences'],
  ['Grief and loss', 'Coping with bereavement and major loss'],
  ['Relationships and family', 'Couple, family and relationship difficulties'],
  ['Sleep problems', 'Insomnia and other sleep difficulties'],
  ['Addiction and substance use', 'Support with substance use and recovery'],
  ['Child and adolescent', 'Concerns affecting children and teenagers'],
];

async function main() {
  for (const [name, description] of SPECIALIZATIONS) {
    await prisma.specialization.upsert({
      where: { name },
      update: {},
      create: { name, description },
    });
  }
  console.log(`Seeded ${SPECIALIZATIONS.length} specializations`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
