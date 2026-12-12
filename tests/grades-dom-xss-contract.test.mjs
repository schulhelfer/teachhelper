import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { normalizeGradeClassFlair } from '../src/shared/school-data/grades.js';

const appSource = await readFile(
  new URL('../src/modules/grades/app.js', import.meta.url),
  'utf8',
);

test('student names are inserted as literal text nodes', () => {
  const start = appSource.indexOf('function appendGradeStudentClassFlair(');
  const end = appSource.indexOf('\nfunction buildGradePeriodKey(', start);
  const helper = appSource.slice(start, end);
  const payload = '<img src=x onerror=alert(1)>"&\'';

  const document = {
    createElement(tagName) {
      return {
        tagName,
        className: '',
        dataset: {},
        children: [],
        attributes: new Map(),
        append(...children) {
          this.children.push(...children);
        },
        setAttribute(name, value) {
          this.attributes.set(name, value);
        },
      };
    },
    createTextNode(textContent) {
      return { type: 'text', textContent };
    },
  };
  const createStudentName = new Function(
    'document',
    'normalizeGradePerformanceFlair',
    'normalizeGradeClassFlair',
    `${helper}\nreturn createGradeStudentNameElement;`,
  )(document, (value) => String(value || ''), normalizeGradeClassFlair);
  const node = createStudentName({ id: 7, classFlair: payload }, payload);

  assert.equal(node.dataset.studentLabel, payload);
  assert.deepEqual(node.children, [{ type: 'text', textContent: payload }]);
});
