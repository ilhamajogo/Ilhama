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
    echo '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.esc($title).' | VorviK</title><style> *{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#304056,#10151f 70%);min-height:100vh;color:#e9e3d5;font:16px system-ui;padding:24px}main{max-width:460px;margin:30px auto;border:1px solid #927950;border-radius:14px;background:#192331;padding:24px}h1{font: bold 44px Georgia;color:#f0d294;margin:0 0 20px}h2{font-size:19px}label{display:block;margin:14px 0}input,select,button,a.btn{font:inherit;width:100%;padding:13px;border:1px solid #927950;border-radius:8px;display:block;margin:7px 0;background:#111a28;color:#fff}button,a.btn{background:#c6a467;color:#151b25;font-weight:bold;text-decoration:none;text-align:center}a{color:#e0c58e}small{color:#b9c4d2}article{border:1px solid #4c5868;padding:12px;border-radius:8px;margin:10px 0}</style><main><h1>VorviK</h1><h2>'.esc($title).'</h2>'.$body.'<p><a href="/">Página inicial</a></p></main></html>'; exit;
}
function field(string $name): string { $v=$_POST[$name]??''; return is_string($v)?$v:''; }
function csrf(): string {return '<input type="hidden" name="csrf" value="'.esc($_SESSION['csrf']).'">';}
function fail(string $msg,int $code=400): never {page('Não foi possível continuar','<p>'.esc($msg).'</p><a class="btn" href="/account">Voltar</a>',$code);}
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
    return '<form method="post" action="'.($register?'/register':'/account/login').'">'.csrf().'<label>E-mail<input type="email" name="email" required maxlength="180" autocomplete="email"></label><label>Senha<input type="password" name="password" required minlength="'.($register?'10':'1').'" maxlength="128" autocomplete="'.($register?'new-password':'current-password').'"></label>'.($register?'<label>Repita a senha<input type="password" name="repeat" required minlength="10" maxlength="128" autocomplete="new-password"></label><small>Cadastro de teste sem confirmação de e-mail. Use uma senha exclusiva.</small>':'').'<button>'.($register?'Criar conta':'Entrar').'</button></form><a href="'.($register?'/account':'/register').'">'.($register?'Já tenho conta':'Criar conta gratuita').'</a>';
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
        page('Conta criada','<p>Agora entre com seu e-mail e senha.</p><a class="btn" href="/account">Entrar</a>');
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
    if($path!=='/account'&&$path!=='/account/')fail('Página não encontrada.',404);
    $body='';
    foreach(query('SELECT name,level,vocation FROM players WHERE account_id=? AND deletion=0 ORDER BY id',[$id])->fetchAll() as $p){$body.='<article><strong>'.esc($p['name']).'</strong><br><small>Nível '.esc($p['level']).' · '.esc($vocations[(int)$p['vocation']]??'Vocação avançada').'</small></article>';}
    $body.='<a class="btn" href="/play">Abrir jogo e selecionar personagem</a><small>Entre no cliente com o mesmo e-mail e senha.</small><h2>Novo personagem</h2><form method="post" action="/account/character">'.csrf().'<label>Nome<input name="name" required minlength="3" maxlength="24"></label><label>Vocação<select name="vocation">';
    foreach($vocations as $v=>$n)$body.='<option value="'.$v.'">'.esc($n).'</option>';
    $body.='</select></label><label>Personagem<select name="sex"><option value="1">Masculino</option><option value="0">Feminino</option></select></label><button>Criar personagem</button></form><form method="post" action="/account/logout">'.csrf().'<button>Sair</button></form>';
    page('Seus personagens',$body);
} catch(Throwable $e) {error_log('VorviK account service failure: '.get_class($e));fail('Serviço temporariamente indisponível.',503);}
