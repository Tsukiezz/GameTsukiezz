SET XACT_ABORT ON;
IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
        Username nvarchar(32) COLLATE Latin1_General_100_CI_AS NOT NULL UNIQUE,
        PasswordHash varchar(256) NOT NULL,
        IsAdmin bit NOT NULL DEFAULT 0,
        IsActive bit NOT NULL DEFAULT 1,
        CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
        LastLoginAt datetime2 NULL
    );
END;
IF OBJECT_ID('dbo.Sessions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Sessions (
        TokenHash char(64) NOT NULL PRIMARY KEY,
        UserId uniqueidentifier NOT NULL REFERENCES dbo.Users(Id) ON DELETE CASCADE,
        ExpiresAt datetime2 NOT NULL,
        CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_Sessions_UserId ON dbo.Sessions(UserId);
END;
IF OBJECT_ID('dbo.PlayerSaves', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PlayerSaves (
        UserId uniqueidentifier NOT NULL PRIMARY KEY REFERENCES dbo.Users(Id) ON DELETE CASCADE,
        SaveJson nvarchar(max) NOT NULL CHECK (ISJSON(SaveJson)=1),
        Revision int NOT NULL DEFAULT 1,
        UpdatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
IF OBJECT_ID('dbo.LoginAttempts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.LoginAttempts (
        AttemptKey char(64) NOT NULL,
        AttemptedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_LoginAttempts_KeyTime ON dbo.LoginAttempts(AttemptKey,AttemptedAt);
END;
IF OBJECT_ID('dbo.AuditLog', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLog (
        Id bigint IDENTITY PRIMARY KEY,
        ActorId uniqueidentifier NULL REFERENCES dbo.Users(Id),
        Action varchar(40) NOT NULL,
        TargetId uniqueidentifier NULL,
        CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
