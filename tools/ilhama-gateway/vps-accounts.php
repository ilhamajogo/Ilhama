<?php
declare(strict_types=1);
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
header('Referrer-Policy: same-origin');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'];
if ($path === '/account/health' && $method === 'GET') {
    header('Content-Type: application/json'); echo '{"accounts":true}'; exit;
}
if (!in_array($method, ['GET','POST'], true)) { http_response_code(405); exit; }
// Some privacy-oriented browsers omit Origin or send "null" for a same-origin form.
// In that case the session-bound CSRF token is still mandatory. Reject explicit
// foreign origins and cross-site Fetch Metadata before handling any form.
if ($method === 'POST') {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
    if (($origin !== '' && $origin !== 'null' && $origin !== 'https://vorvik.duckdns.org')
        || ($site !== '' && $site !== 'same-origin')) {
        fail('Abra o formulário diretamente no VorviK e tente novamente.',403);
    }
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) fail('Formulário muito grande.',413);
}
ini_set('session.use_strict_mode','1');
ini_set('session.use_only_cookies','1');
session_name('__Host-vorvik-account');
session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Strict']);
session_start();
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
function esc($v): string { return htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'); }
function page(string $title,string $body,int $status=200): never {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.esc($title).' | VorviK</title><style>*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 50% 0%,#30445c 0%,#111e2e 40%,#080e17 80%);color:#eae2d0;font:15px system-ui,sans-serif}body:before{content:"";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(120deg,transparent 0 59px,#d9bb7910 60px,transparent 61px);opacity:.3}a{color:#d8bf84}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #efcf88;outline-offset:3px}.shell{position:relative;width:min(100%,510px);margin:auto;padding:26px 18px 38px}.brand{text-align:center;margin:6px 0 25px}.crest{display:block;width:76px;height:86px;margin:0 auto 8px;filter:drop-shadow(0 7px 14px #0008)}.brand strong{display:block;font:bold clamp(42px,12vw,66px) Georgia,serif;letter-spacing:.08em;line-height:1;color:#f0d598;text-shadow:0 3px #7d5b2c}.eyebrow{font-size:10px;letter-spacing:.35em;color:#b6a37a;text-transform:uppercase}.rule{height:1px;background:linear-gradient(90deg,transparent,#af8f50,transparent);margin:20px 0}.panel{position:relative;border:1px solid #9c824d;background:linear-gradient(150deg,#1d2b3b,#101a28 70%);padding:24px 20px;box-shadow:0 16px 55px #0006,inset 0 0 0 3px #0c1622;border-radius:8px}.panel:before,.panel:after{content:"";position:absolute;width:13px;height:13px;border:2px solid #d1ac65;pointer-events:none}.panel:before{top:4px;left:4px;border-right:0;border-bottom:0}.panel:after{bottom:4px;right:4px;border-left:0;border-top:0}h1,h2{font-family:Georgia,serif;color:#f1d89e;line-height:1.2}h1{font-size:26px;margin:0 0 12px}h2{font-size:20px;margin:20px 0 12px}p{line-height:1.55;color:#b9c7d5}small,.muted{color:#9eb0c3;font-size:12px;line-height:1.55}.btn,button{display:block;text-align:center;text-decoration:none;width:100%;border:1px solid #aa9055;border-radius:5px;padding:14px 12px;margin:12px 0;background:linear-gradient(#263d55,#18293b);color:#f2e5c7;font:700 15px system-ui;cursor:pointer;min-height:48px}.btn.primary,button.primary{background:linear-gradient(#e1c181,#ae8847);color:#141d28;box-shadow:inset 0 1px #f3dfb5}.btn.secondary,button.secondary{background:transparent;color:#d2c4a6;border-color:#4a5866}.links{text-align:center;margin-top:18px;font-size:13px}.links a{text-decoration:none}.status{display:flex;align-items:center;justify-content:center;gap:8px;margin:15px auto;color:#afc5b4;font-size:12px}.dot{width:8px;height:8px;border-radius:50%;background:#70b68e}.dot.off{background:#aa9471}.status.off{color:#cbbd9d}.features{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:22px}.feature{padding:12px 5px;text-align:center;border-top:1px solid #526071;color:#b9c7d5;font-size:11px}.feature b{display:block;color:#d9bf85;font:16px Georgia;margin-bottom:5px}.foot{text-align:center;margin:24px 0 0;color:#8494a7;font-size:11px}label{display:block;color:#d7cfba;font-size:13px;margin:16px 0 8px}input,select{display:block;width:100%;font:16px system-ui;color:#f4efdf;background:#0b1521;border:1px solid #53647b;border-radius:5px;padding:13px;margin:7px 0;min-height:48px}article.character{display:flex;gap:13px;align-items:center;padding:14px 10px;border:1px solid #415469;border-radius:5px;background:#0e1c2b;margin:10px 0}.medal{display:grid;place-items:center;width:44px;height:48px;flex:none;border:1px solid #9f8551;border-radius:5px;background:linear-gradient(#344d66,#172536);color:#e1c488;font:bold 22px Georgia}.character strong{display:block;font-size:16px;color:#f1e4c5}.character small{display:block;margin-top:4px}.charlevel{margin-left:auto;text-align:center;color:#dbbe83;font:bold 22px Georgia;white-space:nowrap}.charlevel small{font:10px system-ui;text-transform:uppercase;letter-spacing:1px}.empty{border:1px dashed #526175;padding:18px;text-align:center;border-radius:5px}.sectionhead{display:flex;align-items:center;justify-content:space-between;gap:10px}.sectionhead h1{margin:0}.sectionhead small{white-space:nowrap}@media(min-width:700px){.shell{padding-top:40px}.panel{padding:28px}}</style></head><body><main class="shell"><header class="brand"><svg class="crest" viewBox="0 0 80 90" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M40 4 72 17 69 54Q65 74 40 86 15 74 11 54L8 17Z" fill="#111c2d" stroke="#d4b16c" stroke-width="2"/><path d="M40 12 64 22 61 52Q58 67 40 78 22 67 19 52L16 22Z" fill="#273c53" stroke="#8e7546"/><path d="M23 28h13v3h-4l9 27 9-27h-5v-3h12v3h-4L40 69 26 31h-3Z" fill="#e6ca8d"/><path d="M40 18 43 23 40 27 37 23Z" fill="#8fc5eb"/></svg><strong>VorviK</strong><span class="eyebrow">Online · MMORPG</span></header><section class="panel">'.$body.'</section><footer class="foot"><a href="/">Página inicial</a> · VorviK Online · R1</footer></main></body></html>'; exit;
}
function field(string $name): string { $v=$_POST[$name]??''; return is_string($v)?$v:''; }
function csrf(): string {return '<input type="hidden" name="csrf" value="'.esc($_SESSION['csrf']).'">';}
function fail(string $msg,int $code=400): never {page('Não foi possível continuar','<h1>Não foi possível continuar</h1><p>'.esc($msg).'</p><a class="btn" href="/account">Voltar</a>',$code);}
function redirect(string $path): never {header('Location: '.$path,true,303);exit;}
function db(): PDO {
    static $db;
    if (!$db) $db=new PDO('mysql:host=ilhama-db;port=3306;dbname=ilhama;charset=utf8mb4','vorvik_web',getenv('VORVIK_DB_PASSWORD'),[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    return $db;
}
function query(string $sql,array $params=[]): PDOStatement {$q=db()->prepare($sql);$q->execute($params);return $q;}
function limit(string $key,int $max): void {
    // Bounded, single-host shared throttle; no caller-controlled filenames.
    $f=fopen('/tmp/vorvik-rate-'.$key,'c+');
    if(!$f||!flock($f,LOCK_EX))fail('Serviço ocupado.',503);
    $old=json_decode(stream_get_contents($f),true);
    $now=time();$bucket=is_array($old)&&($old[0]??0)>$now-60?$old:[$now,0];
    $bucket[1]++;rewind($f);ftruncate($f,0);fwrite($f,json_encode($bucket));flock($f,LOCK_UN);fclose($f);
    if($bucket[1]>$max)fail('Muitas tentativas. Tente novamente em instantes.',429);
}
function lock(string $name): void {if((int)query('SELECT GET_LOCK(?,3)',[$name])->fetchColumn()!==1)fail('Serviço ocupado.',503);}
function unlock(string $name): void {query('SELECT RELEASE_LOCK(?)',[$name]);}
function nativeAuth(string $email,string $password): ?int {
    $payload=json_encode(['type'=>'login','email'=>$email,'password'=>$password]);
    $ctx=stream_context_create(['http'=>['method'=>'POST','header'=>"Content-Type: application/json\r\nConnection: close\r\n",'content'=>$payload,'timeout'=>10,'ignore_errors'=>true]]);
    $raw=@file_get_contents('http://ilhama-login:8088/login',false,$ctx,0,2097152);
    $j=is_string($raw)?json_decode($raw,true):null;
    $key=$j['session']['sessionkey']??'';
    if(!is_string($key)||!preg_match('/^[a-f0-9]{64}$/D',$key))return null;
    $id=query('SELECT a.id FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id=? AND s.expires>UNIX_TIMESTAMP() AND a.type=1 AND NOT EXISTS (SELECT 1 FROM players p WHERE p.account_id=a.id AND p.group_id>1 AND p.deletion=0)',[hash('sha256',$key)])->fetchColumn();
    return $id?(int)$id:null;
}
function signIn(int $id): never {session_regenerate_id(true);$_SESSION=['csrf'=>bin2hex(random_bytes(32)),'id'=>$id,'until'=>time()+3600];redirect('/account');}
function account(): ?int {
    $id=$_SESSION['id']??null;
    if(!is_int($id)||($_SESSION['until']??0)<time())return null;
    return query('SELECT id FROM accounts WHERE id=? AND type=1',[$id])->fetchColumn()?$id:null;
}
function loginForm(bool $register): string {
    return '<h1>'.($register?'Criar sua conta':'Entrar no VorviK').'</h1><p>'.($register?'Comece sua jornada e crie seu primeiro personagem.':'Acesse sua conta para escolher seu personagem.').'</p><form method="post" action="'.($register?'/register':'/account/login').'">'.csrf().'<label>E-mail<input type="email" name="email" required maxlength="180" autocomplete="email"></label><label>Senha<input type="password" name="password" required minlength="'.($register?'10':'1').'" maxlength="128" autocomplete="'.($register?'new-password':'current-password').'"></label>'.($register?'<label>Repita a senha<input type="password" name="repeat" required minlength="10" maxlength="128" autocomplete="new-password"></label><small>Cadastro de teste sem confirmação de e-mail. Use uma senha exclusiva.</small>':'').'<button class="primary">'.($register?'Criar conta':'Entrar').'</button></form><div class="links"><a href="'.($register?'/account':'/register').'">'.($register?'Já tenho conta':'Criar conta gratuita').'</a></div>';
}
$vocations=[1=>'Sorcerer',2=>'Druid',3=>'Paladin',4=>'Knight',9=>'Monk'];
try {
    if($method==='POST'&&!hash_equals($_SESSION['csrf'],field('csrf')))fail('A sessão do formulário expirou. Abra a página novamente e preencha os dados.',403);
    if(in_array($path,['/register','/register/','/createaccount','/account/create'],true)){
        if($method==='GET')page('Criar conta',loginForm(true));
        limit('registration',10);
        $email=strtolower(trim(field('email')));$pass=field('password');
        if(strlen($email)>180||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($pass)<10||strlen($pass)>128||$pass!==field('repeat'))fail('Confira o e-mail e as duas senhas.');
        $hash=password_hash($pass,PASSWORD_ARGON2ID,['memory_cost'=>65536,'time_cost'=>3,'threads'=>1]);
        lock('vorvik_web_registration');
        try {
            if(query('SELECT id FROM accounts WHERE email=? LIMIT 1',[$email])->fetchColumn())fail('Não foi possível criar a conta. Se já possui uma, entre pelo login.');
            query('INSERT INTO accounts (name,email,password,type,creation) VALUES (?,?,?,1,UNIX_TIMESTAMP())',['v_'.bin2hex(random_bytes(12)),$email,$hash]);
        } finally {unlock('vorvik_web_registration');}
        // No account privileges can be selected by the visitor.
        $id=nativeAuth($email,$pass);
        if($id)signIn($id);
        page('Conta criada','<h1>Conta criada</h1><p>Agora entre com seu e-mail e senha.</p><a class="btn" href="/account">Entrar</a>');
    }
    if($path==='/account/login'&&$method==='POST'){
        limit('login',20);
        $email=strtolower(trim(field('email')));$pass=field('password');
        if(strlen($email)>180||strlen($pass)>128||!filter_var($email,FILTER_VALIDATE_EMAIL))fail('E-mail ou senha incorretos.',401);
        $id=nativeAuth($email,$pass);if(!$id)fail('E-mail ou senha incorretos, ou serviço ocupado.',401);signIn($id);
    }
    if($path==='/account/logout'&&$method==='POST'){$_SESSION=[];session_destroy();redirect('/account');}
    $id=account();
    if(!$id)page('Entrar',loginForm(false));
    if($path==='/account/character'&&$method==='POST'){
        limit('character',20);
        $name=trim(field('name'));$voc=(int)field('vocation');$sex=field('sex')==='0'?0:1;
        if(!preg_match('/^[A-Za-z]{2,}(?: [A-Za-z]{2,}){0,2}$/D',$name)||strlen($name)<3||strlen($name)>24||!isset($vocations[$voc])||preg_match('/\b(god|gm|admin|moderator|staff|tutor)\b/i',$name))fail('Escolha um nome válido e uma vocação.');
        lock('vorvik_web_character_'.$id);
        try{
            if((int)query('SELECT COUNT(*) FROM players WHERE account_id=? AND deletion=0',[$id])->fetchColumn()>=10)fail('Limite de 10 personagens por conta de teste.');
            if(!query('SELECT id FROM towns WHERE id=8 AND posx>0 AND posy>0 AND posz BETWEEN 0 AND 15')->fetchColumn())fail('Cidade inicial indisponível.',503);
            query('INSERT INTO players (name,group_id,account_id,level,vocation,health,healthmax,experience,lookbody,lookfeet,lookhead,looklegs,looktype,mana,manamax,town_id,conditions,cap,sex) VALUES (?,1,?,8,?,185,185,4200,113,115,95,39,?,90,90,8,?,470,?)',[$name,$id,$voc,$sex===1?129:136,'',$sex]);
        } catch(PDOException $e){if($e->getCode()==='23000')fail('Nome indisponível. Escolha outro.');throw $e;} finally{unlock('vorvik_web_character_'.$id);}
        redirect('/account');
    }
    if($path==='/account/new'&&$method==='GET'){
        $body='<h1>Criar personagem</h1><p>Escolha como sua aventura começará.</p><form method="post" action="/account/character">'.csrf().'<label>Nome<input name="name" required minlength="3" maxlength="24" autocomplete="off" placeholder="Nome do personagem"></label><label>Vocação<select name="vocation">';
        foreach($vocations as $v=>$n)$body.='<option value="'.$v.'">'.esc($n).'</option>';
        $body.='</select></label><label>Personagem<select name="sex"><option value="1">Masculino</option><option value="0">Feminino</option></select></label><button class="primary">Criar personagem</button></form><a class="btn secondary" href="/account">Voltar</a>';
        page('Criar personagem',$body);
    }
    if($path!=='/account'&&$path!=='/account/')fail('Página não encontrada.',404);
    $players=query('SELECT name,level,vocation FROM players WHERE account_id=? AND deletion=0 ORDER BY id',[$id])->fetchAll();
    $body='<div class="sectionhead"><h1>Seus personagens</h1><small>'.count($players).' / 10</small></div><p>Escolha seu aventureiro e entre no mundo.</p>';
    foreach($players as $p){
        $voc=$vocations[(int)$p['vocation']]??'Vocação avançada';
        $body.='<article class="character"><span class="medal" aria-hidden="true">'.esc(substr($voc,0,1)).'</span><div><strong>'.esc($p['name']).'</strong><small>'.esc($voc).'</small></div><div class="charlevel">'.esc($p['level']).'<small>Nível</small></div></article>';
    }
    if(count($players)){
        $body.='<a class="btn primary" href="/play">Jogar</a><small>Por enquanto, confirme o login e o personagem no cliente do jogo.</small>';
    }else{
        $body.='<div class="empty"><p>Você ainda não tem personagens. Crie o primeiro para começar.</p></div>';
    }
    if(count($players)<10)$body.='<a class="btn" href="/account/new">+ Criar personagem</a>';
    $body.='<form method="post" action="/account/logout">'.csrf().'<button class="secondary">Sair da conta</button></form>';
    page('Seus personagens',$body);
} catch(Throwable $e) {error_log('VorviK account service failure: '.get_class($e));fail('Serviço temporariamente indisponível.',503);}
