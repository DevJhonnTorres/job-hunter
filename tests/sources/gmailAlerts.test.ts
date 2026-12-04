import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAlertEmail } from '../../src/sources/gmailAlerts.js';

const fx = (n: string) => readFileSync(`tests/fixtures/${n}`, 'utf8');

describe('parseAlertEmail', () => {
  it('parses LinkedIn alerts into jobs with stable ids and clean urls', () => {
    const jobs = parseAlertEmail('LinkedIn Job Alerts <jobalerts-noreply@linkedin.com>', fx('linkedin-alert.html'));
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      id: 'linkedin-alert:https://www.linkedin.com/comm/jobs/view/3900000001/',
      source: 'linkedin-alert',
      title: 'Desarrollador Backend Node.js',
      company: 'Acme SAS',
      location: 'Cali, Valle del Cauca, Colombia',
      url: 'https://www.linkedin.com/comm/jobs/view/3900000001/',
      description: '',
      salary: 'unknown',
    });
    expect(jobs[1]!.remote).toBe(true);
  });

  it('parses Computrabajo alerts', () => {
    const jobs = parseAlertEmail('Computrabajo <alertas@computrabajo.com>', fx('computrabajo-alert.html'));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      source: 'computrabajo-alert',
      title: 'Desarrollador Web',
      company: 'Tecnología Andina',
      location: 'Cali, Valle del Cauca',
      url: 'https://co.computrabajo.com/ofertas-de-trabajo/oferta-de-trabajo-de-desarrollador-web-en-cali-A1B2C3D4E5',
    });
  });

  it('parses Elempleo alerts', () => {
    const jobs = parseAlertEmail('Elempleo <no-reply@elempleo.com>', fx('elempleo-alert.html'));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      source: 'elempleo-alert',
      title: 'Ingeniero de Software',
      company: 'Soluciones Pacífico',
      location: 'Cali',
    });
  });

  it('keeps the same id when tracking parameters change', () => {
    const a = parseAlertEmail('x@linkedin.com', '<a href="https://www.linkedin.com/comm/jobs/view/1/?trackingId=a">T</a><p>C · L</p>');
    const b = parseAlertEmail('x@linkedin.com', '<a href="https://www.linkedin.com/comm/jobs/view/1/?trackingId=b">T</a><p>C · L</p>');
    expect(a[0]!.id).toBe(b[0]!.id);
  });

  it('returns [] for an unknown sender', () => {
    expect(parseAlertEmail('news@example.com', fx('linkedin-alert.html'))).toEqual([]);
  });

  it('finds the job when the card has a logo link and a title link to the same url', () => {
    const html = '<a href="https://www.linkedin.com/comm/jobs/view/111/?t=1"><img src="logo.png"></a><a href="https://www.linkedin.com/comm/jobs/view/111/?t=2">Backend Dev</a><p>Acme · Cali</p>';
    const jobs = parseAlertEmail('x@linkedin.com', html);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ title: 'Backend Dev', company: 'Acme', location: 'Cali' });
  });

  it('keeps both jobs when cards follow each other with no text in between', () => {
    const html = '<a href="https://www.linkedin.com/comm/jobs/view/1/">Job One</a><a href="https://www.linkedin.com/comm/jobs/view/2/">Job Two</a><p>Beta · Bogotá</p>';
    const jobs = parseAlertEmail('x@linkedin.com', html);
    expect(jobs.map((j) => j.title)).toEqual(['Job One', 'Job Two']);
    expect(jobs[0]!.company).toBe('');
    expect(jobs[1]!.company).toBe('Beta');
  });
});
