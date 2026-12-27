#!/usr/bin/env python3
"""Disposable local validation: fresh pgserver PostgreSQL, Supabase emulation,
consolidated deployment SQL, verification queries, security test suites.
Usage: PYTHONPATH=/tmp/pylibs python3 run_local_validation.py [step ...]
Steps: emulation deploy verify auth-test extra residue  (default: all)
DB data lives in /tmp/ilox-pg/data (throwaway). Logs in ./logs/."""
import subprocess, sys, pathlib, shutil
sys.path.insert(0, '/tmp/pylibs')
import pgserver
ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
PSQL = '/tmp/pylibs/pgserver/pginstall/bin/psql'
DATA = '/tmp/ilox-pg/data'
server = pgserver.get_server(DATA)
def run(name, sql_file=None, sql=None):
    cmd = [PSQL, '-h', DATA, '-U', 'postgres', '-d', 'postgres',
           '-v', 'ON_ERROR_STOP=1', '-X']
    if sql_file: cmd += ['-f', str(sql_file)]
    p = subprocess.run(cmd, input=sql, capture_output=True, text=True)
    log = HERE / 'logs' / f'{name}.log'
    log.write_text(f"$ {' '.join(cmd)}\n--- stdout ---\n{p.stdout}\n--- stderr ---\n{p.stderr}\n--- exit {p.returncode} ---\n")
    print(f'[{name}] exit={p.returncode} log={log.relative_to(ROOT)}')
    tail = (p.stdout + p.stderr).strip().splitlines()
    for line in tail[-6:]: print('   ', line)
    return p.returncode
steps = sys.argv[1:] or ['emulation','deploy','verify','auth-test','extra','residue']
rc = {}
if 'fresh' in steps:
    server.cleanup(); shutil.rmtree(DATA, ignore_errors=True)
    server = pgserver.get_server(DATA); print('[fresh] new empty cluster')
if 'emulation' in steps: rc['emulation'] = run('01_emulation', HERE/'supabase_emulation.sql')
if 'deploy' in steps: rc['deploy'] = run('02_deployment', ROOT/'supabase/deployment/real_estate_initial_deployment.sql')
if 'deploy0007' in steps: rc['deploy0007'] = run('02b_migration_0007', ROOT/'supabase/migrations/0007_security_hardening_storage.sql')
if 'verify' in steps: rc['verify'] = run('03_verify', HERE/'verify_schema.sql')
if 'auth-test' in steps: rc['auth-test'] = run('04_authorization_escalation', ROOT/'supabase/tests/authorization_escalation_security.sql')
if 'auth-test-orig' in steps: rc['auth-test-orig'] = run('04a_authorization_escalation_ORIGINAL', HERE/'backups/authorization_escalation_security.sql.orig')
if 'test0007' in steps: rc['test0007'] = run('05b_migration_0007_tests', ROOT/'supabase/tests/migration_0007_security.sql')
if 'extra' in steps: rc['extra'] = run('05_extra_checks', HERE/'extra_security_checks.sql')
if 'residue' in steps: rc['residue'] = run('06_residue', HERE/'verify_no_residue.sql')
print('RESULTS', rc)
