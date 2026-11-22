import test from "node:test";
import assert from "node:assert/strict";
import {
  parseTranscript,
  getAcademicMetrics,
  getEnrollmentOptimizer,
  detectScheduleConflicts,
  simulatePpcMigration,
  generateTimetableIcs,
  calculateUergsConceptAndExam
} from "../site/js/modules/academic.js";
import { CONFIG } from "../site/js/config.js";

test("CONFIG decodifica censo discente sem expor emails em texto puro no arquivo", () => {
  assert.ok(Array.isArray(CONFIG.STUDENTS_DATABASE));
  assert.equal(CONFIG.STUDENTS_DATABASE.length, 203);
  const found = CONFIG.findStudentByEmail("william-naiff@uergs.edu.br");
  assert.ok(found);
  assert.equal(found.email.toLowerCase(), "william-naiff@uergs.edu.br");
});

test("calculateUergsConceptAndExam calcula conceitos A, B, C, D e E (infrequência)", () => {
  const concA = calculateUergsConceptAndExam(9.5, 9.0, 9.5, 0, 60);
  assert.equal(concA.concept, "A");

  const concB = calculateUergsConceptAndExam(8.0, 8.0, 7.5, 4, 60);
  assert.equal(concB.concept, "B");

  const concC = calculateUergsConceptAndExam(6.0, 6.5, 6.0, 10, 60);
  assert.equal(concC.concept, "C");

  const concD = calculateUergsConceptAndExam(5.0, 5.0, 5.0, 0, 60);
  assert.equal(concD.concept, "D");
  assert.ok(Number(concD.neededInRecovery) >= 6.0);

  // > 25% de faltas em 60h (16h faltadas => 73.3% freq < 75%) => Conceito E
  const concE = calculateUergsConceptAndExam(10, 10, 10, 16, 60);
  assert.equal(concE.concept, "E");
});

test("detectScheduleConflicts detecta conflitos exatos e sobreposições parciais de dia/horário", () => {
  const noConflict = detectScheduleConflicts([
    { code: "CALC-1", dia: "Seg/Qua", horario: "18:30 - 20:15" },
    { code: "CALC-2", dia: "Seg/Qua", horario: "20:25 - 22:00" }
  ]);
  assert.equal(noConflict.length, 0);

  const partialOverlap = detectScheduleConflicts([
    { code: "FIS-1", dia: "Seg/Qua", horario: "18:30 - 22:00" },
    { code: "EQUDIF", dia: "Qua", horario: "20:25 - 22:00" }
  ]);
  assert.equal(partialOverlap.length, 1);
  assert.equal(partialOverlap[0].c1, "FIS-1");
  assert.equal(partialOverlap[0].c2, "EQUDIF");
});

test("getAcademicMetrics e simulatePpcMigration calculam integralização PPC 2019 -> 2024", () => {
  const m = getAcademicMetrics("2024", ["CALC-1", "INTCON"]);
  assert.ok(m.passedDisciplines >= 2);
  assert.ok(m.totalDisciplines > 30);

  const mig = simulatePpcMigration(["CALC-1", "INTCON"]);
  assert.ok(mig.granted2024Codes.includes("CALC-1"));
  assert.ok(Array.isArray(mig.exclusiveNew2024));
});

test("getEnrollmentOptimizer desbloqueia disciplinas após pré-requisitos cumpridos", () => {
  const sampleOffers = [
    { code: "CALC-2", name: "Cálculo 2", dia: "Seg/Qua", horario: "20:25 - 22:00", ativo: true },
    { code: "EQUDIF", name: "Equações Diferenciais", dia: "Seg/Qua", horario: "20:25 - 22:00", ativo: true }
  ];
  const opt = getEnrollmentOptimizer("2024", ["CALC-1", "ALGEOM"], sampleOffers);
  assert.ok(Array.isArray(opt.recommended));
  assert.ok(opt.recommended.some((c) => c.code === "CALC-2"));
});

test("generateTimetableIcs gera arquivo RFC 5545 válido", () => {
  const ics = generateTimetableIcs([
    { code: "ROBOT", name: "Robótica", dia: "Terça", horario: "20:25 - 22:00", professor: "Marcelo Becker", turma: "Lab" }
  ], "2026/2");
  assert.ok(ics.startsWith("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("SUMMARY:ROBOT - Robótica (UERGS)"));
  assert.ok(ics.endsWith("END:VCALENDAR"));
});

test("parseTranscript extrai disciplinas aprovadas de texto bruto", () => {
  const parsed = parseTranscript("CALC-1 Cálculo 1 Aprovado\nINTCON Introdução ao Controle Aprovado");
  assert.ok(parsed && Array.isArray(parsed.completedCodes));
  assert.ok(parsed.completedCodes.includes("CALC-1"));
});
