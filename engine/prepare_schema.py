"""Create a review-only, empty TFS schema candidate from this exact dump format.
Does not run SQL or copy accounts, player records, Znote data, triggers or routines.
"""
import argparse
import pathlib
import re

TABLES = set('accounts account_bans account_ban_history account_viplist guilds guildwar_kills guild_invites guild_membership guild_ranks guild_wars houses house_lists ip_bans market_history market_offers players players_online player_bans player_deaths player_depotitems player_inboxitems player_items player_namelocks player_spells player_storage server_config tile_store'.split())


def candidate(text):
    version = re.findall(r"\('db_version',\s*'(\d+)'\)", text)
    if version != ['20']:
        raise ValueError('Unexpected database version; manual review required')
    creates, alters = [], []
    seen = set()
    for m in re.finditer(r'^CREATE TABLE `([a-z_]+)` \(\n([\s\S]*?)^\) ENGINE=([^\n;]+);\s*$', text, re.M):
        table = m[1]
        if table not in TABLES:
            continue
        if table in seen:
            raise ValueError('Duplicate table: '+table)
        seen.add(table)
        statement = m[0].strip()
        if ';' in statement[:-1] or '/*' in statement or '--' in statement or re.search(r'\b(?:SELECT|INTO\s+OUTFILE|LOAD\s+DATA)\b',statement,re.I):
            raise ValueError('Unexpected SQL in '+table)
        statement = re.sub(r'\bAUTO_INCREMENT=\d+', 'AUTO_INCREMENT=1', statement)
        creates.append(statement)
    if seen != TABLES:
        raise ValueError('Missing core tables: '+', '.join(sorted(TABLES-seen)))
    for m in re.finditer(r'^ALTER TABLE `([a-z_]+)`\s*\n([\s\S]*?);',text,re.M):
        if m[1] not in TABLES:
            continue
        sql=m[0]
        if not re.match(r'\s*ADD CONSTRAINT ',m[2],re.I) or any(x not in TABLES for x in re.findall(r'REFERENCES `([a-z_]+)`',sql,re.I)) or '/*' in sql or '--' in sql:
            raise ValueError('Unexpected constraint: '+m[1])
        alters.append(sql)
    return '-- REVIEW ONLY: empty core schema candidate; no imported player data or triggers.\n'+'\n\n'.join(creates+alters)+"\n\nINSERT INTO `server_config` (`config`, `value`) VALUES ('db_version', '20');\n"

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('dump',type=pathlib.Path);p.add_argument('output',type=pathlib.Path)
    args=p.parse_args();result=candidate(args.dump.read_text(encoding='utf-8-sig'))
    with args.output.open('x',encoding='utf-8') as f:f.write(result)
    print('Candidate generated: 27 empty core tables; database version marker only. Manual review and MariaDB test required.')
