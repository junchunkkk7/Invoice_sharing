#pymysql用connect方法进行连接
# 导入 PyMySQL 库，用它连接和操作 MySQL 数据库。
import pymysql

# 定义执行 SQL 语句的函数；sql_code 是 SQL 模板，params 是要安全传入的参数。
def con_my_sql(sql_code, params=()):
    # 每次调用函数时新建数据库连接，避免复用已经关闭的全局连接。
    conn = pymysql.connect(
        host="localhost",
        port=3306,
        user="root",        
        password="123456",       
        database="demo01",        
        charset="utf8mb4"
    )

    # 开始捕获数据库操作中可能出现的 MySQL 异常。
    try:
        # 检查当前连接是否可用
        conn.ping()
        # 打印 SQL 模板和参数，便于观察程序实际准备执行的内容。
        print(sql_code, params)
        #通过游标对象对数据库服务发出sql语句
        #创建游标；DictCursor 会让查询结果以字典形式返回。
        cursor = conn.cursor(pymysql.cursors.DictCursor) #返回数据是字典形式，而不是数组
        #执行SQL模板,并把参数单独传入;不要用字符串拼接生成 SQL。
        cursor.execute(sql_code, params)
        # 判断这条 SQL 是否是查询语句；SELECT 执行后 cursor.description 不为空。
        if cursor.description:
            # 取回所有查询结果；DictCursor 会让每一行以字典形式返回。
            result = cursor.fetchall()
        else:
            #提交事务,让INSERT等修改真正保存到数据库。
            conn.commit()
            #记录受影响的行数；INSERT 成功时通常为 1。
            result = cursor.rowcount
        #关闭游标，释放游标占用的资源。
        cursor.close()
        #关闭连接
        conn.close()
        return result #查询返回结果列表；普通执行返回受影响行数，INSERT成功通常为1
    except pymysql.MySQLError as err_massage:
        #回滚
        conn.rollback()
        #关闭连接
        conn.close()
        return type(err_massage), err_massage


